"""離線處理匿名彙總；不連線、不輸出個別使用者。"""
import argparse
import datetime as dt
import json
import re
import sys

DIMS = ('campaign', 'session_source', 'session_medium', 'content', 'landing', 'device')
CUTOFF = dt.date(2026, 12, 24)
FUNNEL = ('entry', 'tool', 'generate')

def date(value):
    try:
        return dt.date.fromisoformat(value)
    except (ValueError, TypeError):
        raise ValueError('invalid date') from None

def count(value):
    return isinstance(value, int) and not isinstance(value, bool) and value >= 0

def build(data, public=False):
    if not isinstance(data, dict):
        raise ValueError('invalid root')
    start, end = date(data.get('period_start')), date(data.get('period_end'))
    complete = date(data.get('complete_through'))
    if start > end:
        raise ValueError('invalid period')
    sha = data.get('deployment_sha', '')
    timestamp = data.get('deployment_time', '')
    known_sha = '4d7bc1a30242a873676f43993469562e07e5f3a0'
    if sha not in (known_sha, known_sha[:8]):
        raise ValueError('invalid deployment SHA')
    if not isinstance(timestamp, str) or not re.fullmatch(r'\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ', timestamp):
        raise ValueError('invalid deployment time')
    try:
        dt.datetime.strptime(timestamp, '%Y-%m-%dT%H:%M:%SZ')
    except ValueError:
        raise ValueError('invalid deployment time') from None
    if timestamp != '2026-12-24T02:06:08Z':
        raise ValueError('invalid deployment time')
    threshold = data.get('public_minimum', 20)
    if not count(threshold) or threshold < 20:
        raise ValueError('invalid minimum')
    mixed = {date(x) for x in data.get('mixed_version_days', [])} | {CUTOFF}
    records = data.get('records')
    if not isinstance(records, list):
        raise ValueError('records required')
    group_keys = sorted({
        tuple(r['dimensions'][k] for k in DIMS)
        for r in records
        if isinstance(r, dict)
        and isinstance(r.get('dimensions'), dict)
        and all(isinstance(r['dimensions'].get(k), str) and r['dimensions'].get(k)
                for k in DIMS)
    })
    group_ids = {key: 'G%03d' % (i + 1) for i, key in enumerate(group_keys)}
    seen, output, unknown, details = set(), [], set(), []
    if not records:
        unknown.add('NO_RECORDS')
    for r in records:
        if not isinstance(r, dict):
            raise ValueError('invalid record')
        dims = r.get('dimensions', {})
        if not isinstance(dims, dict):
            raise ValueError('invalid dimensions')
        if dims.get('campaign') == '202612_ga4_verify':
            continue
        keydims = tuple(dims.get(k) for k in DIMS)
        if any(not isinstance(x, str) or not x for x in keydims):
            unknown.add('MISSING_DIMENSIONS')
            continue
        kind = r.get('kind')
        if kind not in ('ordered_funnel_users', 'd7_cohort', 'event_totals'):
            unknown.add('UNKNOWN_KIND')
            continue
        try:
            a, b = date(r.get('start')), date(r.get('end'))
        except ValueError:
            unknown.add('MISSING_RECORD_DATE')
            continue
        if a > b or a < start or b > end:
            raise ValueError('invalid record period')
        identity = (kind, keydims, a, b, r.get('return_condition') if kind == 'd7_cohort' else '')
        if identity in seen:
            raise ValueError('DUPLICATE_RECORD')
        seen.add(identity)
        # 全期去重資料無法拆分混版污染；不把每日去重數加成週去重。
        if any(a <= day <= b for day in mixed):
            unknown.add('MIXED_VERSION_DAY:' + ','.join(str(day) for day in sorted(mixed) if a <= day <= b))
            details.append({'group': group_ids[keydims], 'start': str(a), 'end': str(b), 'reason': 'MIXED_VERSION_DAY'})
            continue
        if kind == 'event_totals':
            unknown.add('EVENT_TOTALS_NOT_FUNNEL')
            details.append({'group': group_ids[keydims], 'start': str(a), 'end': str(b), 'reason': 'EVENT_TOTALS_NOT_FUNNEL'})
            continue
        expected_identity = 'ga4_device_based' if kind == 'd7_cohort' else 'ga4_reporting_identity'
        if r.get('scope') != 'first_touch_session_dimensions' or r.get('device_scope') != 'first_touch' or r.get('identity') != expected_identity:
            unknown.add('SOURCE_SCOPE_UNKNOWN')
            details.append({'group': group_ids[keydims], 'start': str(a), 'end': str(b), 'reason': 'SOURCE_SCOPE_UNKNOWN'})
            continue
        item = {'kind': kind, 'period_start': str(a), 'period_end': str(b)}
        item['group'] = group_ids[keydims]
        if public:
            item['channel'] = 'facebook/' + keydims[2] if keydims[1] == 'facebook' and keydims[2] in ('group', 'social') else 'other'
        if not public:
            item['dimensions'] = dict(zip(DIMS, keydims))
        if kind == 'ordered_funnel_users':
            clean_start = max(start, CUTOFF + dt.timedelta(days=1))
            if a != clean_start or b != end or b > complete or r.get('sequence') != 'closed_ordered' or r.get('deduplicated_period') != 'full_period':
                unknown.add('FUNNEL_PERIOD_OR_SEQUENCE_UNKNOWN')
                continue
            values = r.get('users', {})
            if not isinstance(values, dict) or any(not count(values.get(k)) for k in FUNNEL):
                unknown.add('MISSING_FUNNEL_USERS')
                continue
            if not values['entry'] >= values['tool'] >= values['generate']:
                raise ValueError('invalid ordered funnel')
            item['ratios'] = {}
            for label, n, d in [('tool_per_entry', values['tool'], values['entry']), ('generate_per_tool', values['generate'], values['tool']), ('generate_per_entry', values['generate'], values['entry'])]:
                item['ratios'][label] = ratio(n, d, public, threshold, unknown)
            if not public:
                item['users'] = {k: values[k] for k in FUNNEL}
        else:
            if a <= CUTOFF:
                unknown.add('PRE_CUTOVER')
                continue
            if a + dt.timedelta(days=7) in mixed:
                unknown.add('MIXED_VERSION_DAY:' + str(a + dt.timedelta(days=7)))
                continue
            if a != b or r.get('return_condition') not in ('page_view', 'any_event'):
                unknown.add('COHORT_DEFINITION_UNKNOWN')
                continue
            item['return_condition'] = r['return_condition']
            if a + dt.timedelta(days=7) > complete:
                item['result'] = {'status': 'IMMATURE', 'ratio': None}
                unknown.add('IMMATURE')
            elif r.get('coverage_complete') is not True:
                item['result'] = {'status': 'UNKNOWN', 'ratio': None}
                unknown.add('COVERAGE_UNKNOWN')
            elif not count(r.get('cohort_users')) or not count(r.get('return_users')):
                item['result'] = {'status': 'UNKNOWN', 'ratio': None}
                unknown.add('MISSING_COHORT_USERS')
            else:
                n, d = r['return_users'], r['cohort_users']
                if n > d:
                    raise ValueError('invalid cohort')
                item['result'] = ratio(n, d, public, threshold, unknown)
                if not public:
                    item['cohort_users'], item['return_users'] = d, n
        output.append(item)
    output.sort(key=lambda x: json.dumps(x, sort_keys=True, ensure_ascii=True))
    primary = {(x['group'], x['period_start']) for x in output
               if x['kind'] == 'd7_cohort' and x['return_condition'] == 'page_view'}
    auxiliary = {(x['group'], x['period_start']) for x in output
                 if x['kind'] == 'd7_cohort' and x['return_condition'] == 'any_event'}
    for group, day in sorted(auxiliary - primary):
        details.append({'group': group, 'start': day, 'end': day,
                        'reason': 'D7_PRIMARY_MISSING'})
    if not primary or auxiliary - primary:
        unknown.add('D7_PRIMARY_MISSING')
    return {
        'period_start': str(start), 'period_end': str(end),
        'complete_through': str(complete), 'deployment_sha': sha,
        'deployment_time': timestamp,
        'method': 'first_touch_session_dimensions / first_touch_device; funnel reporting identity, cohort device based',
        'rules': {
            'funnel': 'closed ordered deduplicated full-period users; tool/entry, generate/tool, generate/entry',
            'd7_primary': 'first touch cohort; Day 7 page_view users / Day 0 cohort users',
            'd7_auxiliary': 'any_event separately; mature complete cohorts only',
            'public_minimum': threshold,
        },
        'groups': output, 'unknown': sorted(unknown),
        'unknown_details': sorted(details, key=lambda x: json.dumps(x, sort_keys=True)),
    }

def ratio(n, d, public, threshold, unknown):
    if d == 0:
        unknown.add('ZERO_DENOMINATOR')
        return {'status': 'UNKNOWN', 'ratio': None}
    if d < threshold or n < threshold or d - n < threshold:
        return {'status': 'INSUFFICIENT_SAMPLE', 'ratio': None if public else round(n / d, 6)}
    return {'status': 'OK', 'ratio': round(n / d, 6)}

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--input', required=True)
    parser.add_argument('--format', choices=('markdown', 'json'), default='markdown')
    parser.add_argument('--public-safe', action='store_true')
    args = parser.parse_args()
    try:
        with open(args.input, encoding='utf-8') as f:
            report = build(json.load(f), args.public_safe)
        encoded = json.dumps(report, ensure_ascii=False, sort_keys=True, indent=2)
        if args.format == 'markdown':
            encoded = '# 每週量測報告\n\n期間：%s ～ %s；資料完整至：%s\n\n部署：%s / %s\n\n口徑：%s\n\n' % (report['period_start'], report['period_end'], report['complete_through'], report['deployment_sha'], report['deployment_time'], report['method'])
            encoded += '\n'.join('- %s：%s' % (k, v) for k, v in report['rules'].items())
            encoded += '\n\n| 群組 | 類型 | 期間 | 結果與狀態 |\n|---|---|---|---|\n'
            for row in report['groups']:
                metrics = row.get('ratios', {row.get('return_condition', 'D7'): row.get('result', {})})
                result = '; '.join('%s: %s (%s)' % (key, value['ratio'] if value['ratio'] is not None else '—', value['status']) for key, value in metrics.items())
                if not args.public_safe:
                    result += '; ' + str(row.get('dimensions', {})).replace('|', '&#124;')
                    result += '; ' + str(row.get('users', {'cohort_users': row.get('cohort_users'), 'return_users': row.get('return_users')}))
                else:
                    result += '; ' + row['channel']
                encoded += '| %s | %s | %s – %s | %s |\n' % (row['group'], row['kind'], row['period_start'], row['period_end'], result)
            encoded += '\n未知：' + (', '.join(report['unknown']) or '無') + '\n'
            encoded += '\n'.join('- ' + ', '.join(str(v) for v in entry.values()) for entry in report['unknown_details'])
        sys.stdout.buffer.write((encoded + '\n').encode('utf-8'))
    except (ValueError, TypeError, KeyError, OSError, json.JSONDecodeError) as exc:
        code = 'DUPLICATE_RECORD' if str(exc) == 'DUPLICATE_RECORD' else 'INVALID_INPUT'
        sys.stderr.write(code + '\n')
        return 1
    return 0

if __name__ == '__main__':
    raise SystemExit(main())
