"""將操作人員記錄的 Explore 匯出轉為既有離線報表格式。"""
import argparse
import csv
import datetime as dt
import hashlib
import io
import json
import re
import sys
from pathlib import Path

import growth_weekly_report as engine

TOOL_PATH = r'^/tools/(chinese-worksheet|chinese-exam|english-dictation|english-spelling|english-flashcards|english-story-exam|math-exam)/$'
FUNNEL_DEFINITION = {'entry_event': 'first_visit', 'tool_event': 'page_view', 'tool_page_path_regex': TOOL_PATH, 'generate_event': 'tool_generate'}


class SafeParser(argparse.ArgumentParser):
    def error(self, message):
        self.exit(2, 'INVALID_ARGUMENTS\n')


def canonical(value):
    return json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(',', ':'), allow_nan=False).encode('utf-8')


def unique_json(text):
    def pairs(items):
        result = {}
        for key, value in items:
            if key in result:
                raise ValueError('duplicate key')
            result[key] = value
        return result
    return json.loads(text, object_pairs_hook=pairs)


def convert(text, metadata, fmt):
    query = metadata['query']
    if not isinstance(query, dict) or any(not query.get(k) for k in ('property', 'period_start', 'period_end', 'filters', 'report_identity', 'report_type')):
        raise ValueError('query incomplete')
    kind = query['report_type']
    if kind not in ('explore_closed_ordered_funnel', 'explore_cohort'):
        raise ValueError('unsupported source')
    for key in ('period_start', 'period_end') + (('extract_start', 'extract_end') if kind == 'explore_cohort' else ()):
        if not isinstance(query.get(key), str) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}', query[key]):
            raise ValueError('bad date')
        engine.date(query[key])
    mapping = metadata['columns']
    fixed = metadata.get('fixed_dimensions', {})
    if not isinstance(mapping, dict) or not isinstance(fixed, dict) or any(k not in engine.DIMS for k in fixed) or set(fixed) & set(mapping):
        raise ValueError('bad mapping')
    if fixed and (metadata.get('fixed_dimensions_verified') is not True or not isinstance(query['filters'], dict) or query['filters'].get('fixed_dimensions') != fixed):
        raise ValueError('unverified filters')
    if any(not isinstance(v, str) or not v.strip() for v in fixed.values()) or any(not isinstance(v, str) or not v for v in mapping.values()) or len(set(mapping.values())) != len(mapping):
        raise ValueError('bad mapping')
    metric_keys = ('active_users',) if kind == 'explore_closed_ordered_funnel' else ('cohort_users', 'return_users')
    allowed = {'active_users': 'Active users', 'cohort_users': 'Day 0 active users', 'return_users': 'Day 7 active users'}
    if any(k in mapping and mapping[k] != allowed[k] for k in metric_keys):
        raise ValueError('unsupported metric')
    steps = metadata.get('steps', {})
    if kind == 'explore_closed_ordered_funnel' and (not isinstance(steps, dict) or set(steps) != set(engine.FUNNEL) or any(not isinstance(v, str) or not v for v in steps.values()) or len(set(steps.values())) != 3):
        raise ValueError('steps incomplete')
    fingerprint = {'query': query, 'columns': mapping, 'steps': steps,
                   'fixed_dimensions': fixed, 'fixed_dimensions_verified': metadata.get('fixed_dimensions_verified'),
                   'scope': metadata.get('scope'), 'device_scope': metadata.get('device_scope'),
                   'sequence': metadata.get('sequence'), 'deduplicated_period': metadata.get('deduplicated_period'),
                   'cohort_definition': metadata.get('cohort_definition'),
                   'ga4_property_timezone': metadata.get('ga4_property_timezone')}
    digest = hashlib.sha256(canonical(fingerprint)).hexdigest()
    expected = metadata.get('expected_sha256')
    if expected is not None and (not isinstance(expected, str) or expected != digest):
        raise ValueError('fingerprint mismatch')
    if fmt == 'csv':
        lines = text.lstrip('\ufeff').splitlines(keepends=True)
        while lines and (not lines[0].strip() or lines[0].lstrip().startswith('#')):
            line = lines.pop(0)
            match = re.match(r'^\s*#\s*(Start|End) date\s*:\s*(\d{4}-?\d{2}-?\d{2})\s*$', line, re.I)
            if re.match(r'^\s*#\s*(Start|End) date\b', line, re.I) and not match:
                raise ValueError('bad export date')
            if match:
                value = match.group(2).replace('-', '')
                key = ('extract_start' if match.group(1).lower() == 'start' else 'extract_end') if kind == 'explore_cohort' else ('period_start' if match.group(1).lower() == 'start' else 'period_end')
                if value != query[key].replace('-', ''):
                    raise ValueError('export period mismatch')
        reader = csv.DictReader(io.StringIO(''.join(lines)), strict=True)
        if not reader.fieldnames or len(reader.fieldnames) != len(set(reader.fieldnames)):
            raise ValueError('bad header')
        if {'event name', 'event count'} & {x.strip().casefold() for x in reader.fieldnames}:
            raise ValueError('event schema')
        rows = list(reader)
    else:
        rows = unique_json(text.lstrip('\ufeff'))
        if not isinstance(rows, list):
            raise ValueError('bad rows')
    if not rows:
        raise ValueError('no rows')
    grouped = {}
    reverse = {v: k for k, v in steps.items()}
    missing = False
    for row in rows:
        if not isinstance(row, dict) or None in row or any(not isinstance(k, str) for k in row) or {'event name', 'event count'} & {k.strip().casefold() for k in row}:
            raise ValueError('bad row')
        if kind == 'explore_cohort':
            acquisition_value = row.get(mapping.get('acquisition_date', ''))
            if acquisition_value is None or acquisition_value == '':
                missing = True
                continue
            if acquisition_value != query['period_start']:
                raise ValueError('acquisition mismatch')
        dims = tuple(fixed.get(k) if k in fixed else row.get(mapping.get(k, '')) for k in engine.DIMS)
        if dims[0] == '202612_ga4_verify':
            continue
        if any(not isinstance(x, str) or not x.strip() for x in dims):
            missing = True
            continue
        group = grouped.setdefault(dims, {})
        if kind == 'explore_closed_ordered_funnel':
            label = row.get(mapping.get('step', ''))
            step = reverse.get(label)
            if not label:
                missing = True; group['_missing'] = True; continue
            if step is None:
                raise ValueError('bad step')
            if step in group:
                raise ValueError('duplicate step')
            group[step] = row.get(mapping.get('active_users', ''))
        else:
            if group:
                raise ValueError('duplicate cohort')
            group.update({k: row.get(mapping.get(k, '')) for k in metric_keys})
    records = []
    for dims, values in sorted(grouped.items()):
        needed = engine.FUNNEL if kind == 'explore_closed_ordered_funnel' else metric_keys
        parsed = {}
        for key in needed:
            value = values.get(key)
            if value is None or value == '':
                missing = True
                continue
            if isinstance(value, bool) or not re.fullmatch(r'0|[1-9][0-9]*', str(value)):
                raise ValueError('bad metric')
            parsed[key] = int(value)
        cohort_missing_return_only = kind == 'explore_cohort' and set(parsed) == {'cohort_users'}
        if values.get('_missing') or (len(parsed) != len(needed) and not cohort_missing_return_only):
            missing = True
            continue
        record = {'kind': 'ordered_funnel_users' if kind == 'explore_closed_ordered_funnel' else 'd7_cohort', 'start': query['period_start'], 'end': query['period_end'],
                        'dimensions': dict(zip(engine.DIMS, dims)),
                        'scope': metadata.get('scope'), 'device_scope': metadata.get('device_scope'),
                        'identity': query['report_identity'], 'sequence': metadata.get('sequence') if kind != 'explore_closed_ordered_funnel' or query.get('funnel_definition') == FUNNEL_DEFINITION else None,
                        'deduplicated_period': metadata.get('deduplicated_period')}
        if kind == 'explore_closed_ordered_funnel':
            record['users'] = parsed
        else:
            definition = metadata.get('cohort_definition') or {}
            if not isinstance(definition, dict):
                raise ValueError('bad cohort')
            acquisition = engine.date(query['period_start'])
            extract_start = engine.date(query.get('extract_start'))
            extract_end = engine.date(query.get('extract_end'))
            if query['period_end'] != query['period_start'] or extract_start > acquisition or extract_end < acquisition:
                raise ValueError('bad cohort dates')
            semantics = (definition.get('acquisition') == 'first_touch' and definition.get('granularity') == 'daily' and definition.get('calculation') == 'standard' and definition.get('identity') == 'ga4_device_based')
            record.update(parsed, return_condition=definition.get('return_condition'),
                          coverage_complete=definition.get('coverage_complete') is True and semantics and extract_end >= acquisition + dt.timedelta(days=7))
            if not semantics:
                record['scope'] = None
            # An export ending before day 7 cannot demonstrate completeness.
            if extract_end < acquisition + dt.timedelta(days=7):
                metadata_complete = engine.date(metadata['complete_through'])
                if metadata_complete > extract_end:
                    metadata = dict(metadata, complete_through=str(extract_end))
        records.append(record)
    result = {k: metadata.get(k) for k in ('complete_through', 'feature_baseline_sha', 'serving_deployment_sha', 'ga4_property_timezone', 'deployment_receipt')}
    receipt = result['deployment_receipt']
    receipt_keys = ('serving_sha', 'baseline_ancestor_verified', 'status', 'run_id', 'pages_deployment_id', 'pages_success_at', 'stable_cutover_at', 'stable_cutover_verified', 'serving_interval_end', 'serving_interval_end_verified')
    if isinstance(receipt, dict):
        result['deployment_receipt'] = {k: receipt[k] for k in receipt_keys if k in receipt}
    if not query.get('timezone') or query['timezone'] != result['ga4_property_timezone']:
        result['ga4_property_timezone'] = None
    result.update(period_start=query['period_start'], period_end=query['period_end'], records=records)
    result['mixed_version_days'] = metadata.get('mixed_version_days', [])
    if 'public_minimum' in metadata:
        result['public_minimum'] = metadata['public_minimum']
    result['_intake_status'] = 'UNKNOWN_MISSING_FIELDS' if missing else 'OK'
    return result, digest


def write_output(path, encoded):
    stream = path.open('xb')
    try:
        with stream:
            stream.write(encoded)
    except BaseException:
        path.unlink(missing_ok=True)
        raise


def main():
    parser = SafeParser(description=__doc__)
    parser.add_argument('--input', required=True)
    parser.add_argument('--metadata', required=True)
    parser.add_argument('--format', choices=('csv', 'json'), required=True)
    parser.add_argument('--cross-check', help='私人 JSON，獨立核對使用者數；限單一群組')
    parser.add_argument('--public-safe', action='store_true')
    parser.add_argument('--output', help='私人 UTF-8 輸出路徑')
    try:
        args = parser.parse_args()
        output_path = Path(args.output) if args.output else None
        if output_path is not None:
            output_resolved = output_path.resolve()
            sources = (args.input, args.metadata, args.cross_check)
            if any(output_resolved == Path(source).resolve() for source in sources if source is not None):
                sys.stderr.write('OUTPUT_MATCHES_INPUT\n')
                return 1
        meta = unique_json(Path(args.metadata).read_text(encoding='utf-8-sig'))
        data, digest = convert(Path(args.input).read_text(encoding='utf-8-sig'), meta, args.format)
        intake_status = data.pop('_intake_status')
        report = engine.build(data, args.public_safe)
        check = 'NOT_CHECKED'
        check_keys = engine.FUNNEL if meta['query']['report_type'] == 'explore_closed_ordered_funnel' else ('cohort_users', 'return_users')
        fields = {k: 'NOT_CHECKED' for k in check_keys}
        if args.cross_check:
            ui = unique_json(Path(args.cross_check).read_text(encoding='utf-8-sig'))
            if len(data['records']) > 1 or not isinstance(ui, dict):
                raise ValueError('invalid cross-check')
            record = data['records'][0] if data['records'] else {}
            values = record.get('users', record)
            fields = {k: ('UNKNOWN' if not engine.count(ui.get(k)) or not engine.count(values.get(k)) else 'MATCH' if ui[k] == values[k] else 'MISMATCH') for k in check_keys}
            check = 'MISMATCH' if 'MISMATCH' in fields.values() else 'UNKNOWN' if 'UNKNOWN' in fields.values() else 'MATCH'
        if check == 'MISMATCH':
            sys.stdout.buffer.write(json.dumps({'cross_check': fields}, sort_keys=True).encode('utf-8') + b'\n')
            return 1
        unknown = sorted({x.split(':')[0] for x in report['unknown']} | ({intake_status} if intake_status != 'OK' else set()))
        if args.public_safe:
            # Expose only ratio/status pairs; group identity, dates and counts stay private.
            out = {'cross_check': fields, 'results': [x.get('ratios', x.get('result', {})) for x in report['groups']], 'status': unknown}
        else:
            out = dict(data, intake={'query_sha256': digest, 'cross_check': fields, 'unknown': unknown})
        encoded = json.dumps(out, ensure_ascii=False, sort_keys=True, indent=2).encode('utf-8') + b'\n'
        if output_path is not None:
            try:
                write_output(output_path, encoded)
            except FileExistsError:
                sys.stderr.write('OUTPUT_EXISTS\n')
                return 1
        else:
            sys.stdout.buffer.write(encoded)
        return 0
    except (ValueError, TypeError, KeyError, OSError, csv.Error, UnicodeError, OverflowError):
        sys.stderr.write('INVALID_INPUT\n')
        return 1


if __name__ == '__main__':
    raise SystemExit(main())
