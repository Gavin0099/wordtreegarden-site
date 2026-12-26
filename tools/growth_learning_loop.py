"""Local learning ledger. P3/P4 concepts: Hao0321/claude-skill-social-post v2.6.1 (MIT).

All cooperating writers must use append_outcome. The ledger itself is locked for
read, validation and append. Rates count tool_generate events per session; they
are not probabilities. Decisions are provisional, never automatically applied.
"""
import hashlib
import json
import math
import os
import threading
from datetime import datetime
from pathlib import Path

COHORT = ('platform', 'content_type', 'surface', 'maturity')
IDENTITY = ('post_id', *COHORT, 'published_at')
MATURITIES = frozenset(('D1', 'D7', 'D28'))
CORE_METRICS = ('tool_generate', 'sessions')
_LOCK = threading.Lock()


def _canonical(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True,
                      separators=(',', ':'), allow_nan=False)


def _number(value):
    if type(value) not in (int, float):
        return False
    try:
        return math.isfinite(value) and 0 <= value <= 10**15
    except (OverflowError, ValueError):
        return False


def _timestamp(value):
    if not isinstance(value, str) or 'T' not in value:
        return False
    try:
        parsed = datetime.fromisoformat(value.replace('Z', '+00:00'))
        return parsed.tzinfo is not None and parsed.utcoffset() is not None
    except (ValueError, OverflowError):
        return False


def _validate(record):
    if not isinstance(record, dict) or record.get('record_type') not in ('outcome', 'correction'):
        raise ValueError('invalid record type')
    for key in ('post_id', *COHORT, 'published_at'):
        if not isinstance(record.get(key), str) or not record[key].strip():
            raise ValueError('missing ' + key)
    if record['maturity'] not in MATURITIES:
        raise ValueError('invalid maturity')
    if not _timestamp(record['published_at']):
        raise ValueError('invalid published_at')
    if 'timestamp' in record and not _timestamp(record['timestamp']):
        raise ValueError('invalid timestamp')
    if record['record_type'] == 'correction':
        if not isinstance(record.get('corrects_record_id'), str) or not record['corrects_record_id'].strip():
            raise ValueError('missing correction target')
    for key in ('metrics', 'cost'):
        values = record.get(key)
        if not isinstance(values, dict) or any(not isinstance(k, str) or not k.strip() for k in values):
            raise ValueError('invalid ' + key)
        if any(value is not None and not _number(value) for value in values.values()):
            raise ValueError('invalid numeric value')
    if 'record_id' in record and (not isinstance(record['record_id'], str) or not record['record_id'].strip()):
        raise ValueError('invalid record id')
    try:
        _canonical(record)
    except (TypeError, ValueError, OverflowError):
        raise ValueError('invalid JSON record') from None


def _same_identity(left, right):
    return all(left.get(key) == right.get(key) for key in IDENTITY)


def _without_id(record):
    return {key: value for key, value in record.items() if key != 'record_id'}


def _validate_history(records):
    """Validate sequential authority, rejecting any ambiguous persisted ledger."""
    ids = {}
    outcomes = {}
    for record in records:
        _validate(record)
        record_id = record.get('record_id')
        if not record_id or record_id in ids:
            raise ValueError('missing or duplicate ledger record id')
        if record['record_type'] == 'outcome':
            key = (record['post_id'], record['maturity'])
            if key in outcomes:
                raise ValueError('duplicate or conflicting ledger outcome')
            outcomes[key] = record
        else:
            target = ids.get(record['corrects_record_id'])
            if target is None or not _same_identity(record, target):
                raise ValueError('invalid correction target')
        ids[record_id] = record
    return ids, outcomes


def _read_ledger(handle):
    handle.seek(0)
    data = handle.read()
    if data and not data.endswith(b'\n'):
        raise ValueError('incomplete ledger line')
    try:
        text = data.decode('utf-8')
        rows = text.split('\n')
        records = [json.loads(line) for line in rows[:-1]] if data else []
    except (UnicodeError, ValueError):
        raise ValueError('invalid ledger') from None
    return _validate_history(records)


def _lock_file(handle):
    handle.seek(0)
    if os.name == 'nt':
        import msvcrt
        msvcrt.locking(handle.fileno(), msvcrt.LK_LOCK, 1)
    else:
        import fcntl
        fcntl.flock(handle.fileno(), fcntl.LOCK_EX)


def _unlock_file(handle):
    handle.seek(0)
    if os.name == 'nt':
        import msvcrt
        msvcrt.locking(handle.fileno(), msvcrt.LK_UNLCK, 1)
    else:
        import fcntl
        fcntl.flock(handle.fileno(), fcntl.LOCK_UN)


ALLOWED_KEYS = frozenset({'record_type', 'post_id', 'platform', 'content_type', 'surface', 'maturity',
                          'published_at', 'timestamp', 'metrics', 'cost', 'record_id', 'corrects_record_id',
                          'permalink', 'utm_campaign', 'utm_content'})


def append_outcome(ledger_path, record, *, allow_in_repo=False):
    """Validate and atomically append one outcome or explicit correction."""
    if not isinstance(record, dict):
        raise ValueError('invalid record')
    if set(record) - ALLOWED_KEYS:
        raise ValueError('unexpected record fields')
    row = dict(record)
    _validate(row)
    from tools.growth_daily_brief import safe_dest
    path = Path(ledger_path)
    safe_dest(path.parent, 'offline', allow_in_repo is True)
    if row['record_type'] == 'correction' and not path.exists():
        raise ValueError('invalid correction target')
    row.setdefault('record_id', hashlib.sha256(_canonical(_without_id(row)).encode('utf-8')).hexdigest())
    with _LOCK:
        with path.open('a+b') as handle:
            _lock_file(handle)
            try:
                ids, outcomes = _read_ledger(handle)
                previous = ids.get(row['record_id'])
                if previous is not None:
                    if previous == row:
                        return {'status': 'DUPLICATE', 'dedup_skipped': True, 'record_id': row['record_id']}
                    raise ValueError('record id conflict')
                if row['record_type'] == 'outcome':
                    previous = outcomes.get((row['post_id'], row['maturity']))
                    if previous is not None:
                        if _without_id(previous) == _without_id(row):
                            return {'status': 'DUPLICATE', 'dedup_skipped': True, 'record_id': previous['record_id']}
                        raise ValueError('conflicting outcome requires correction')
                else:
                    target = ids.get(row['corrects_record_id'])
                    if target is None or not _same_identity(row, target):
                        raise ValueError('invalid correction target')
                handle.seek(0, os.SEEK_END)
                handle.write((_canonical(row) + '\n').encode('utf-8'))
                handle.flush()
                return {'status': 'APPENDED', 'dedup_skipped': False, 'record_id': row['record_id']}
            finally:
                _unlock_file(handle)


def _effective_rows(records, selector):
    """Ignore invalid records, dangling corrections, and ambiguous outcomes."""
    known = {}
    effective = {}
    originals = {}
    conflicts = set()
    for row in records:
        try:
            _validate(row)
        except (ValueError, TypeError):
            continue
        if tuple(row.get(key) for key in COHORT) != selector:
            continue
        record_id = row.get('record_id')
        if record_id and record_id in known:
            if known[record_id] != row:
                for post in (row['post_id'], known[record_id]['post_id']):
                    conflicts.add(post)
                    effective.pop(post, None)
            continue
        post = row['post_id']
        if row['record_type'] == 'outcome':
            if post in originals:
                if _without_id(originals[post]) != _without_id(row):
                    conflicts.add(post)
                    effective.pop(post, None)
            elif post not in conflicts:
                originals[post] = row
                effective[post] = row
        else:
            target = known.get(row['corrects_record_id'])
            if target is None or post in conflicts or not _same_identity(row, target):
                continue
            effective[post] = row
        if record_id:
            known[record_id] = row
    return list(effective.values())


def evaluate_cohort(records, *, platform, content_type, surface, maturity, min_sample=3, compare_to=None):
    selector = (platform, content_type, surface, maturity)
    if (any(not isinstance(value, str) or not value.strip() for value in selector)
            or maturity not in MATURITIES or type(min_sample) is not int or min_sample < 1):
        raise ValueError('invalid cohort')
    if compare_to is not None:
        if not isinstance(compare_to, (tuple, list)) or tuple(compare_to) != selector:
            return {'decision': 'COHORT_MISMATCH', 'rule_proposal': None}
    rows = _effective_rows(records, selector)
    keys = set(CORE_METRICS)
    for row in rows:
        keys.update(row['metrics'])
    means = {}
    for key in sorted(keys):
        values = [row['metrics'].get(key) for row in rows]
        values = [value for value in values if _number(value)]
        means[key] = sum(values) / len(values) if values else None
    pairs = [(row['metrics'].get('tool_generate'), row['metrics'].get('sessions')) for row in rows]
    pairs = [(events, sessions) for events, sessions in pairs
             if _number(events) and _number(sessions) and sessions >= 1]
    rate = sum(events for events, _ in pairs) / sum(sessions for _, sessions in pairs) if pairs else None
    result = {'decision': 'INSUFFICIENT', 'rule_proposal': None,
              'sample_size': len(rows), 'measured_sample': len(pairs),
              'pooled_generates_per_session': rate, 'metric_means': means,
              'maturity': maturity, 'rationale': None, 'next_single_variable': None,
              'operational_decision': 'WAIT_D28' if maturity != 'D28' else 'NOT_APPLIED'}
    if len(pairs) < min_sample:
        return result
    decision = 'KEEP' if rate >= 0.10 else 'CHANGE' if rate >= 0.03 else 'PAUSE'
    rationale = (f'{decision}: pooled {rate:.4f} generates per session; provisional cutoffs 0.10 and 0.03. '
                 'Future same-cohort observations can disprove this signal.')
    variable = 'opening message'
    result.update(decision=decision, rationale=rationale, next_single_variable=variable,
                  rule_proposal={'status': 'PROPOSED_WAIT_OWNER', 'decision': decision,
                                 'maturity': maturity, 'rationale': rationale,
                                 'next_single_variable': variable})
    return result
