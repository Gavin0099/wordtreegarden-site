"""Build local, review-only growth packs from supplied evidence and draft copy."""

import argparse
import hashlib
import json
import os
import re
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

# The existing daily brief uses sibling imports. Direct CLI invocation also
# needs the repository root for the newer modules' package imports.
if __package__ in (None, ''):
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
else:
    sys.path.insert(0, str(Path(__file__).resolve().parent))

from growth_connectors import redact_secrets
from growth_daily_brief import ROOT, atomic_write, safe_dest
from tools import growth_asset_gate, growth_learning_loop, growth_social_post, growth_topic_radar


TZ = timezone(timedelta(hours=8))
HANDOFF_VERSION = 'wtg-autoloop-handoff-v1'
SOURCES = ('facebook', 'threads', 'ga4')
SOURCE_STATUSES = frozenset({
    'OK', 'PARTIAL', 'WAIT_DATA', 'UNKNOWN', 'DISABLED', 'AUTH_ERROR', 'API_ERROR',
    'WAIT_OWNER_AUTH', 'WAIT_OWNER_CREDENTIALS', 'MISSING_DEPENDENCY',
})
SIGNALS = (
    'fb_followers', 'fb_posts_7d', 'fb_engagement_7d', 'fb_clicks_7d', 'fb_views_7d',
    'threads_posts_7d', 'views_yesterday', 'views_7d', 'tool_generate_yesterday',
    'tool_generate_7d', 'sessions_yesterday', 'sessions_7d',
)
DRAFT_FIELDS = ('fb_body', 'threads_body', 'utm_campaign', 'utm_content', 'route_key')
FALSE_FLAGS = {'publish_performed': False, 'write_api_called': False}


def _day(value):
    if type(value) is date:
        return value
    parsed = date.fromisoformat(value)
    if parsed.isoformat() != value:
        raise ValueError('invalid date')
    return parsed


def quota_receipt_digest(receipt):
    canonical = json.dumps(receipt, ensure_ascii=False, sort_keys=True, separators=(',', ':'), allow_nan=False)
    return hashlib.sha256(canonical.encode('utf-8')).hexdigest()


def verify_unattended_quota(*, quota_source, verified_date, today, used_minutes,
                            monthly_budget=155, reserve_minutes=5,
                            quota_receipt=None, quota_receipt_sha256=None, clock_today=None):
    def wait(reason):
        return {'ok': False, 'status': 'WAIT_OWNER_QUOTA', 'reason': reason}

    if quota_source != 'verified_api':
        return wait('UNVERIFIED_SOURCE')
    if not isinstance(quota_receipt_sha256, str) or not re.fullmatch(r'[0-9a-f]{64}', quota_receipt_sha256):
        return wait('MISSING_QUOTA_RECEIPT')
    try:
        current_day = _day(clock_today) if clock_today is not None else datetime.now(TZ).date()
        same_day = _day(verified_date) == _day(today) == current_day
    except (TypeError, ValueError):
        same_day = False
    if not same_day:
        return wait('VERIFICATION_DATE_MISMATCH')
    if any(type(value) is not int or value < 0 for value in (used_minutes, monthly_budget, reserve_minutes)):
        return wait('INVALID_MINUTES')
    if not isinstance(quota_receipt, dict):
        return wait('UNVERIFIED_QUOTA_RECEIPT')
    endpoint = quota_receipt.get('provider_endpoint')
    fetched_at = quota_receipt.get('fetched_at')
    if (not isinstance(endpoint, str) or not endpoint.startswith('https://api.github.com/')
            or not isinstance(fetched_at, str) or not fetched_at.strip()
            or quota_receipt.get('quota_source') != quota_source
            or quota_receipt.get('verified_date') != _day(verified_date).isoformat()
            or quota_receipt.get('used_minutes') != used_minutes):
        return wait('UNVERIFIED_QUOTA_RECEIPT')
    try:
        if quota_receipt_digest(quota_receipt) != quota_receipt_sha256:
            return wait('UNVERIFIED_QUOTA_RECEIPT')
    except (TypeError, ValueError):
        return wait('UNVERIFIED_QUOTA_RECEIPT')
    if used_minutes + reserve_minutes > monthly_budget:
        return wait('MONTHLY_BUDGET_EXCEEDED')
    return {'ok': True, 'status': 'OK'}


def _source_statuses(values):
    clean = {}
    for source in SOURCES:
        status = values.get(source)
        if isinstance(status, dict):
            status = status.get('status')
        if isinstance(status, str) and status in SOURCE_STATUSES:
            clean[source] = status
    return clean


def _aggregate_signals(values):
    clean = {}
    for key in SIGNALS:
        if key in values:
            value = values[key]
            if value is None or (type(value) is int and 0 <= value <= 10**15):
                clean[key] = value
    return clean


def _known_secrets():
    return [os.environ.get(key, '').strip() for key in (
        'FB_ACCESS_TOKEN', 'META_ACCESS_TOKEN', 'THREADS_ACCESS_TOKEN', 'GH_TOKEN',
        'GITHUB_TOKEN', 'GOOGLE_APPLICATION_CREDENTIALS',
    )]


def build_private_handoff_packet(*, date_str, run_id, sources_status, aggregate_signals,
                                 brief_md_sha256, window='7d'):
    """Project the receipt onto its allowlist without persisting or sending it."""
    day = _day(date_str)
    if (not isinstance(run_id, str) or not re.fullmatch(r'[a-zA-Z0-9_-]{1,80}', run_id)
            or redact_secrets(run_id, _known_secrets()) != run_id):
        raise ValueError('invalid run ID')
    if window not in ('1d', '7d'):
        raise ValueError('invalid handoff window')
    if not isinstance(brief_md_sha256, str) or not re.fullmatch(r'[a-f0-9]{64}', brief_md_sha256):
        raise ValueError('invalid brief SHA-256')
    return {'schema_version': HANDOFF_VERSION, 'date': day.isoformat(), 'run_id': run_id,
            'window': window, 'sources_status': _source_statuses(sources_status),
            'aggregate_signals': _aggregate_signals(aggregate_signals),
            'brief_md_sha256': brief_md_sha256, **FALSE_FLAGS}


def verify_handoff_packet(packet, brief_md_text):
    wait = {'ok': False, 'status': 'WAIT_HANDOFF'}
    if not isinstance(packet, dict) or not isinstance(brief_md_text, str) or not brief_md_text.strip():
        return wait
    try:
        digest = hashlib.sha256(brief_md_text.encode('utf-8')).hexdigest()
        if digest != packet.get('brief_md_sha256'):
            return wait
        expected = build_private_handoff_packet(
            date_str=packet['date'], run_id=packet['run_id'], window=packet['window'],
            sources_status=packet['sources_status'], aggregate_signals=packet['aggregate_signals'],
            brief_md_sha256=digest,
        )
        if packet != expected or any(packet[key] is not False for key in FALSE_FLAGS):
            return wait
    except (AttributeError, KeyError, TypeError, ValueError):
        return wait
    return {'ok': True, 'status': 'OK'}


METRIC_NOTES = {
    'views_yesterday': 'GA4 白名單公開路由 screenPageViews（非 sessions）',
    'views_7d': 'GA4 白名單公開路由 screenPageViews 7 日合計（非 sessions）',
    'fb_clicks_7d': 'FB Graph API post_clicks（全類型貼文點擊，非純外部連結點擊）',
    'fb_engagement_7d': 'FB Graph API post_reactions_by_type_total（不含留言與分享，窗口截至昨日）',
}


def _owner_markdown(pack):
    lines = [f"# 每日成長審閱包 {pack['date']}", '', f"資料類型 `{pack['data_class']}`。",
             '', '## 昨日與七日狀態', '', f"資料窗口截至 {pack['metrics_through']}（含當日）。"]
    for source, status in pack['sources_status'].items():
        lines.append(f'- {source} — `{status}`')
    lines.append(f"- 七日窗口自 {pack['seven_day_start']} 起。")
    metrics = dict.fromkeys(('views_yesterday', 'tool_generate_yesterday', 'views_7d', 'tool_generate_7d'))
    metrics.update(pack['aggregate_signals'])
    for key, value in metrics.items():
        note = f'（{METRIC_NOTES[key]}）' if key in METRIC_NOTES else ''
        lines.append(f"- `{key}` — {value if value is not None else 'WAIT_DATA'}{note}")
    lines += ['', '## 候選題材', '', f"`{pack['topic_radar']['status']}`"]
    for topic in pack['topic_radar']['selected']:
        lines += [f"- {topic['title']}（{topic['observed_date']}，{topic['signal_origin']}）",
                  f"  - 訊號：{topic['visible_demand_signal']}。家長需求：{topic['parent_pain_point']}。",
                  f"  - 產品證據 `{topic['product_fact_id']}`。來源 {topic['source_url']}"]
    lines += ['', '## Facebook／Threads 草稿', '',
              '> 審閱提醒：草稿中任何具體產品操作宣稱，須於發布前由 Owner 對照正式站實測確認。', '']
    if not pack['channel_drafts']:
        lines.append('`WAIT_DATA`')
    for item in pack['channel_drafts']:
        lines += [f"### {item['topic_key']}", '',
                  f"`{item['status']}` · `{item.get('reason', 'WAIT_OWNER_APPROVAL')}`", '']
        for draft in item.get('drafts', []):
            lines += [f"**{draft['channel']}** · `{draft['link_mode']}`", '', draft['body'], '',
                      f"版本 `{draft['draft_sha256']}`", '']
            if draft['verified_url']:
                lines += [f"候選 UTM {draft['verified_url']}", '']
    learning = pack['learning_loop']
    reel = pack['reel']
    lines += ['', '## 素材與成效', '', f"- 圖卡 — `{pack['card_asset']['status']}`",
              f"- Reel — `{reel['decision']}`，已用 credits `{reel['estimated_credits_spent']}`"]
    if reel['storyboard']:
        lines.append(f"- Reel 分鏡候選 — {reel['storyboard']}")
    if reel['projected_cost'] is not None:
        lines.append(f"- Reel 預估 credits — {reel['projected_cost']}")
    cohort = ' × '.join(learning['cohort'].values())
    lines += [f"- Learning Loop — `{learning['decision']}`（{cohort}）",
              f"- 可衡量樣本 {learning.get('measured_sample', 'UNKNOWN')} / {learning.get('sample_size', 'UNKNOWN')}"]
    if learning.get('rationale'):
        lines.append(f"- {learning['rationale']}")
    lines += ['', '## 交接與額度', '', f"- 簡報交接 — `{pack['handoff']['status']}`",
              f"- 額度 — `{pack['quota']['status']}`",
              '- `publish_performed: false`', '- `write_api_called: false`']
    return '\n'.join(lines) + '\n'


def run_autoloop_packet(config_data, *, today, out_dir, allow_in_repo=False):
    """Build an Owner pack. See LOOP-07 for the local JSON input fields."""
    out = safe_dest(out_dir, 'offline', allow_in_repo is True)
    day = _day(today)
    if not isinstance(config_data, dict):
        raise ValueError('invalid config')
    synthetic = config_data.get('synthetic') is True
    if any((parent / '.git').exists() for parent in (out, *out.parents)) and not synthetic:
        raise ValueError('repository output requires a synthetic fixture')
    if out.is_relative_to(ROOT / '.github'):
        raise ValueError('repository automation destination forbidden')

    radar = growth_topic_radar.select_topics(
        config_data.get('candidates', []), today=day,
        recent_14d_keys=config_data.get('recent_14d_keys', []), max_topics=5,
    )
    copy_by_topic = config_data.get('drafts_by_topic', {})
    drafts = []
    used_campaigns = set()
    for topic in radar['selected']:
        key = topic['topic_key']
        if key not in copy_by_topic:
            result = {'status': 'NOT_READY', 'reason': 'MISSING_CHANNEL_COPY'}
        else:
            copy = copy_by_topic[key]
            result = growth_social_post.build_channel_drafts(
                topic, used_campaigns=used_campaigns, **{field: copy.get(field) for field in DRAFT_FIELDS},
            )
        drafts.append({'topic_key': key, **result})

    card = growth_asset_gate.evaluate_card_asset(config_data.get('card_asset'))
    reel = growth_asset_gate.evaluate_reel_decision(config_data.get('reel_proposal'))
    storyboard = reel['storyboard']
    if storyboard is not None and (not isinstance(storyboard, str)
                                   or growth_topic_radar._unsafe(storyboard)
                                   or growth_social_post.LINK.search(storyboard)):
        raise ValueError('invalid storyboard')
    cost = reel['projected_cost']
    if cost is not None and not growth_learning_loop._number(cost):
        raise ValueError('invalid projected cost')

    cohort = {'platform': 'facebook', 'content_type': 'post', 'surface': 'feed', 'maturity': 'D28'}
    selection = config_data.get('cohort', {})
    for key in cohort:
        if key in selection:
            cohort[key] = selection[key]
        if not isinstance(cohort[key], str) or not re.fullmatch(r'[a-zA-Z][a-zA-Z0-9_-]{0,39}', cohort[key]):
            raise ValueError('invalid cohort field')
    learning = growth_learning_loop.evaluate_cohort(
        config_data.get('outcome_records', []), **cohort,
        min_sample=selection.get('min_sample', 3), compare_to=selection.get('compare_to'),
    )
    if 'metric_means' in learning:
        learning['metric_means'] = {k: learning['metric_means'][k] for k in growth_learning_loop.CORE_METRICS}

    handoff_packet = config_data.get('handoff_packet')
    handoff = verify_handoff_packet(handoff_packet, config_data.get('brief_md_text'))
    if handoff['ok'] and handoff_packet['date'] != day.isoformat():
        handoff = {'ok': False, 'status': 'WAIT_HANDOFF'}
    evidence = handoff_packet if handoff['ok'] else config_data
    statuses = dict.fromkeys(SOURCES, 'WAIT_DATA')
    statuses.update(_source_statuses(evidence.get('sources_status', {})))
    quota_input = config_data.get('quota', {})
    quota = verify_unattended_quota(today=day, **{key: quota_input.get(key) for key in (
        'quota_source', 'verified_date', 'used_minutes', 'quota_receipt', 'quota_receipt_sha256',
    )})

    pack = {'date': day.isoformat(), 'data_class': 'SYNTHETIC' if synthetic else 'PRIVATE_INPUT',
            'metrics_through': (day - timedelta(days=1)).isoformat(),
            'seven_day_start': (day - timedelta(days=7)).isoformat(),
            'sources_status': statuses, 'aggregate_signals': _aggregate_signals(evidence.get('aggregate_signals', {})),
            'topic_radar': radar, 'channel_drafts': drafts, 'card_asset': card, 'reel': reel,
            'learning_loop': {**learning, 'cohort': cohort}, 'handoff': handoff, 'quota': quota, **FALSE_FLAGS}
    serialized = json.dumps(pack, ensure_ascii=False, indent=2, allow_nan=False) + '\n'
    markdown = _owner_markdown(pack)
    secrets = _known_secrets()
    if any(redact_secrets(content, secrets) != content for content in (serialized, markdown)):
        raise ValueError('unsafe output')

    out.mkdir(parents=True, exist_ok=True)
    if safe_dest(out, 'offline', allow_in_repo is True) != out:
        raise ValueError('destination changed')
    name = 'autoloop-owner-pack-' + day.isoformat()
    atomic_write(out / (name + '.json'), serialized)
    atomic_write(out / (name + '.md'), markdown)
    return pack


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--date', required=True)
    parser.add_argument('--input', type=Path, required=True)
    parser.add_argument('--out-dir', required=True)
    parser.add_argument('--allow-in-repo', action='store_true')
    args = parser.parse_args(argv)
    try:
        config = json.loads(args.input.read_text(encoding='utf-8'))
        run_autoloop_packet(config, today=args.date, out_dir=args.out_dir,
                            allow_in_repo=args.allow_in_repo)
    except (AttributeError, OSError, OverflowError, TypeError, ValueError):
        print('ERROR: invalid input, unsafe destination, or local file failure', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
