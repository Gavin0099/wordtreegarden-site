"""Private daily brief runner; external sources are queried only after quota checks."""
import hashlib
import json
import math
import os
import re
import sys
import time
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import growth_connectors as connectors
import growth_daily_brief as brief

TZ = timezone(timedelta(hours=8))
SOURCES = ('facebook', 'threads', 'ga4')
QUOTA_MESSAGE = '無法可靠確認剩餘額度或將超過月預算，已中止執行'


def _secret_values():
    return [os.environ.get(k) for k in ('FB_ACCESS_TOKEN', 'META_ACCESS_TOKEN', 'THREADS_ACCESS_TOKEN', 'FB_PAGE_ID', 'THREADS_USER_ID', 'GA4_PROPERTY_ID', 'GOOGLE_APPLICATION_CREDENTIALS')]


def _json(value):
    # Redact structured values before encoding: redacting serialized JSON can break syntax.
    return json.dumps(brief.scrub_value(value, _secret_values()), ensure_ascii=False, indent=2) + '\n'


def _receipt_md(r):
    return ('# 每日成長簡報執行紀錄 ' + r['date'] + '\n\n'
            + '\n'.join('- ' + key + ': ' + json.dumps(value, ensure_ascii=False, sort_keys=True)
                        for key, value in r.items()) + '\n\n'
            + '`write_api_called` covers writes to Facebook, Threads, and GA4. '
              'The workflow may write a #551 ledger comment only in the verified private repository after quota approval.\n')


def main(argv=None):
    lock = None
    acquired = None
    try:
        p = brief.Parser()
        p.add_argument('--date', default=datetime.now(TZ).date().isoformat())
        p.add_argument('--out-dir', required=True)
        p.add_argument('--mode', choices=('live', 'offline'), required=True)
        p.add_argument('--fixture')
        p.add_argument('--run-id', default=os.environ.get('GITHUB_RUN_ID') or datetime.now(TZ).strftime('local-%Y%m%dT%H%M%S%f'))
        p.add_argument('--monthly-budget-minutes', type=int, default=155)
        p.add_argument('--used-minutes-this-month')
        p.add_argument('--quota-verified', action='store_true')
        p.add_argument('--force-rerun', action='store_true')
        p.add_argument('--allow-in-repo', action='store_true')
        p.add_argument('--include-private-summary', action='store_true')
        a = p.parse_args(argv)
        day = date.fromisoformat(a.date)
        if day.isoformat() != a.date or not re.fullmatch(r'[A-Za-z0-9_.-]{1,100}', a.run_id): raise ValueError()
        if a.fixture and a.mode != 'offline': raise ValueError()
        if a.monthly_budget_minutes < 0: raise ValueError()
        out = brief.safe_dest(a.out_dir, a.mode, a.allow_in_repo)
        out.mkdir(parents=True, exist_ok=True)
        if brief.safe_dest(out, a.mode, a.allow_in_repo) != out: raise ValueError()
        lock = out / ('.growth-' + a.date + '.lock')
        lock.mkdir()  # Atomic per date, including on Windows. Never steal a stale lock.
        acquired = lock
        started = time.monotonic()
        receipt_path = out / ('receipt-' + a.date + '.json')
        quota_ok = a.mode == 'offline'
        if a.mode == 'live' and a.quota_verified and re.fullmatch(r'[0-9]+', a.used_minutes_this_month or ''):
            try:
                quota_ok = int(a.used_minutes_this_month) + 5 <= a.monthly_budget_minutes
            except ValueError:
                pass  # An unparseable usage value cannot verify quota.
        if quota_ok and receipt_path.is_file() and not a.force_rerun:
            old = json.loads(receipt_path.read_text(encoding='utf-8'))
            if old.get('schema_version') == 'wtg-cloud-receipt-v1' and old.get('date') == a.date and old.get('mode') == a.mode and old.get('status') == 'OK':
                old['dedup_skipped'] = True
                print(_json(old), end='')
                return 0
        evidence = {}
        if quota_ok:
            providers = brief.synthetic(a.fixture) if a.mode == 'offline' else {
                'facebook': connectors.fetch_facebook_daily(a.date),
                'threads': connectors.fetch_threads_daily(a.date),
                'ga4': connectors.fetch_ga4_daily(a.date)}
            data = brief.scrub_value(brief.build(day, providers, a.mode), _secret_values())
            json_text = _json(data)
            md_text = connectors.redact_secrets(brief.markdown(data), _secret_values())
            # Invalidate a previous commit marker before replacing evidence files.
            if receipt_path.exists():
                receipt_path.unlink()
            for ext, content in (('json', json_text), ('md', md_text)):
                name = 'daily-brief-' + a.date + '.' + ext
                brief.atomic_write(out / name, content)
                evidence[ext] = {'filename': name, 'sha256': hashlib.sha256(content.encode('utf-8')).hexdigest()}
            statuses = {k: providers[k]['status'] for k in SOURCES}
            diagnostics = {}
            for k in SOURCES:
                entry = {f: providers[k][f] for f in ('http_status', 'meta_error_code') if type(providers[k].get(f)) is int}
                auth_reason = providers[k].get('auth_reason')
                if isinstance(auth_reason, str) and auth_reason in connectors.GA4_AUTH_REASONS:
                    entry['auth_reason'] = auth_reason
                if entry:
                    diagnostics[k] = entry
            if a.mode == 'live':
                if statuses['facebook'] == 'OK' and providers['facebook'].get('insights_status') not in (None, 'OK'):
                    statuses['facebook'] = 'PARTIAL'
                if statuses['threads'] == 'OK' and any(v is None for v in providers['threads'].get('topic_counts', {}).values()):
                    statuses['threads'] = 'PARTIAL'
            successes = sum(status == 'OK' for status in statuses.values())
            status = 'OK' if successes == 3 else 'PARTIAL' if successes or 'PARTIAL' in statuses.values() else 'BLOCKED'
        else:
            statuses = dict.fromkeys(SOURCES, 'WAIT_OWNER_QUOTA')
            diagnostics = {}
            status = 'WAIT_OWNER_QUOTA'
        elapsed = max(0, time.monotonic() - started)
        minutes = max(1, math.ceil(elapsed / 60))
        receipt = {'schema_version':'wtg-cloud-receipt-v1', 'date':a.date, 'timezone':'Asia/Taipei', 'run_id':a.run_id,
                   'mode':a.mode, 'status':status, 'sources_status':statuses, 'evidence_ref':evidence,
                   'duration_seconds':round(elapsed, 3), 'billed_minutes_estimate':minutes,
                   'cost_usd_estimate':round(minutes * .006, 4), 'quota_verified':a.quota_verified,
                   'dedup_skipped':False, 'publish_performed':False, 'write_api_called':False}
        if diagnostics:
            receipt['sources_diagnostics'] = diagnostics
        if quota_ok and a.include_private_summary:
            fb_p = providers.get('facebook', {})
            th_p = providers.get('threads', {})
            ga_d = providers.get('ga4', {}).get('data') or {}
            def _sum_map(m):
                if not isinstance(m, dict) or not m: return None
                vals = [v for v in m.values() if type(v) is int and v >= 0]
                return sum(vals) if len(vals) == len(m) else None
            def _int_or_none(v):
                return v if type(v) is int and 0 <= v <= 10**15 else None
            receipt['private_aggregate_signals'] = {
                'fb_followers': _int_or_none(fb_p.get('followers')),
                'fb_posts_7d': _int_or_none(fb_p.get('posts_7d')),
                'fb_engagement_7d': _int_or_none(fb_p.get('engagement_7d')),
                'fb_clicks_7d': _int_or_none(fb_p.get('clicks_7d')),
                'fb_views_7d': _int_or_none(fb_p.get('views_7d')),
                'threads_posts_7d': _int_or_none(th_p.get('posts_7d')),
                'ga4_tool_generate_yesterday': _int_or_none(ga_d.get('tool_generate_yesterday')),
                'ga4_tool_generate_7d': _int_or_none(ga_d.get('tool_generate_7d')),
                'ga4_views_yesterday_total': _sum_map(ga_d.get('views_yesterday')),
                'ga4_views_7d_total': _sum_map(ga_d.get('views_7d')),
            }
        if not quota_ok:
            receipt['message'] = QUOTA_MESSAGE
        receipt = brief.scrub_value(receipt, _secret_values())
        # A quota denial must preserve the completed receipt for this date.
        preserve = False
        if not quota_ok and receipt_path.is_file():
            try:
                prior = json.loads(receipt_path.read_text(encoding='utf-8'))
                preserve = isinstance(prior, dict) and prior.get('status') == 'OK' and prior.get('date') == a.date
            except (ValueError, OSError):
                pass
        if not preserve:
            brief.atomic_write(out / ('receipt-' + a.date + '.md'), connectors.redact_secrets(_receipt_md(receipt), _secret_values()))
            brief.atomic_write(receipt_path, _json(receipt))  # Commit marker: written last.
        print(_json(receipt), end='')
        if not quota_ok:
            print(connectors.redact_secrets(QUOTA_MESSAGE, _secret_values()), file=sys.stderr)
            return 3
        return 0 if status == 'OK' else 2
    except Exception:
        print(connectors.redact_secrets('ERROR: invalid input, unsafe destination, concurrent run, or local failure', _secret_values()), file=sys.stderr)
        return 1
    finally:
        if acquired is not None:
            try: acquired.rmdir()
            except OSError: pass


if __name__ == '__main__':
    sys.exit(main())
