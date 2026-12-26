"""Offline selection of public topic signals with structural evidence checks."""
from datetime import date
import re
import unicodedata
from urllib.parse import unquote, urlsplit

VERIFIED_PRODUCT_FACTS = frozenset({'zh_worksheet_115', 'zh_exam_115', 'zh_context_exam', 'en_300_words', 'zh_reading_60', 'phone_to_pc_handoff'})
FIELDS = ('topic_key', 'title', 'source_url', 'observed_date', 'source_kind', 'visible_demand_signal', 'parent_pain_point', 'product_fact_id', 'demand_score')
UNSAFE = re.compile(r'[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?<!\d)(?:\+?\d[\d ()-]{7,}\d)(?!\d)|\b[A-Z][12]\d{8}\b|\b(?:sk|api[_-]?key|token)[-_:= ]+[a-z0-9_-]{8,}\b|ignore\s+(?:all\s+)?(?:previous|prior)\s+instructions|system\s+prompt|<\s*/?\s*(?:system|assistant)\s*>|忽略.{0,20}(?:指令|指示|前文|先前)|系統提示|自動發文已上線|story2video\s*已上線|自動回覆已上線|ig\s*自動發布', re.I)


def _unsafe(value):
    text = unicodedata.normalize('NFKC', value)
    for _ in range(3):
        # ISO dates are evidence dates, not phone numbers.
        if UNSAFE.search(re.sub(r'(?<!\d)\d{4}-\d{2}-\d{2}(?!\d)', '', text)):
            return True
        text = unicodedata.normalize('NFKC', unquote(text))
    return False


def _valid_url(value):
    if not isinstance(value, str) or not value or any(c.isspace() or ord(c) < 32 or ord(c) == 127 for c in value) or '\\' in value:
        return False
    try:
        parsed = urlsplit(value)
        host = parsed.hostname
        host = host.encode('idna').decode('ascii') if host else ''
        labels = host.split('.')
        return (parsed.scheme == 'https' and bool(host) and parsed.username is None and parsed.password is None
                and all(re.fullmatch(r'[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?', label) for label in labels) and not host.startswith('.')
                and not host.endswith('.') and '..' not in host and parsed.port != 0
                and not re.search(r'%(?![0-9a-fA-F]{2})', value))
    except (ValueError, UnicodeError):
        return False


def _parse_date(value):
    if not isinstance(value, str) or not re.fullmatch(r'[0-9]{4}-[0-9]{2}-[0-9]{2}', value):
        return None
    try:
        return date.fromisoformat(value)
    except ValueError:
        return None


def _valid_evidence(topic):
    return (isinstance(topic, dict) and isinstance(topic.get('topic_key'), str)
            and bool(topic['topic_key'].strip()) and not _unsafe(topic['topic_key'])
            and _valid_url(topic.get('source_url')) and not _unsafe(topic['source_url'])
            and _parse_date(topic.get('observed_date')) is not None
            and isinstance(topic.get('product_fact_id'), str)
            and topic['product_fact_id'] in VERIFIED_PRODUCT_FACTS)


def select_topics(candidates, *, today, recent_14d_keys=(), max_topics=5, max_age_days=14):
    if isinstance(today, str):
        today = _parse_date(today)
    if type(today) is not date or type(max_topics) is not int or max_topics < 0 or type(max_age_days) is not int or max_age_days < 0:
        raise ValueError('invalid date or limits')
    recent_14d_keys = {k.strip().casefold() for k in recent_14d_keys if isinstance(k, str)}
    eligible, rejected = [], []
    for index, item in enumerate(candidates):
        reason = None
        if not isinstance(item, dict) or any(not isinstance(item.get(k), str) or not item[k].strip() for k in FIELDS[:-1]):
            reason = 'INVALID_FIELDS'
        elif any(_unsafe(item[k]) for k in FIELDS[:-1]):
            reason = 'UNSAFE_CONTENT'
        elif item['source_kind'] not in ('public_signal', 'own_aggregate'):
            reason = 'INVALID_SOURCE_KIND'
        elif item['product_fact_id'] not in VERIFIED_PRODUCT_FACTS:
            reason = 'UNVERIFIED_PRODUCT_FACT'
        elif item['topic_key'].strip().casefold() in recent_14d_keys:
            reason = 'RECENT_TOPIC'
        elif type(item.get('demand_score')) is not int or not 0 <= item['demand_score'] <= 100:
            reason = 'INVALID_SCORE'
        elif not _valid_url(item['source_url']):
            reason = 'INVALID_URL'
        else:
            observed = _parse_date(item['observed_date'])
            if observed is None:
                reason = 'INVALID_DATE'
            elif observed > today:
                reason = 'FUTURE_DATE'
            elif (today - observed).days > max_age_days:
                reason = 'EXPIRED_DATE'
        if reason:
            rejected.append({'index': index, 'reason': reason})
        else:
            eligible.append((index, {k: item[k] for k in FIELDS}))
    eligible.sort(key=lambda entry: (-entry[1]['demand_score'], -_parse_date(entry[1]['observed_date']).toordinal(), entry[1]['topic_key']))
    selected, seen = [], set()
    for index, item in eligible:
        norm_key = item['topic_key'].strip().casefold()
        if norm_key in seen:
            rejected.append({'index': index, 'reason': 'DUPLICATE_TOPIC'})
            continue
        seen.add(norm_key)
        item['signal_origin'] = item['source_kind']
        if len(selected) < max_topics:
            selected.append(item)
    return {'status': 'READY' if selected else 'WAIT_DATA', 'selected': selected, 'rejected': rejected}
