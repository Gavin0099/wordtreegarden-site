import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
import ga4_export_adapter as adapter
import growth_weekly_report as engine

CSV = (ROOT / 'tests/fixtures/ga4_explore_export_sample.csv').read_text(encoding='utf-8')


def meta():
    return {'query': {'property': 'synthetic', 'period_start': '2026-12-25', 'period_end': '2026-12-31', 'filters': {'exclude_campaign': '202612_ga4_verify'}, 'report_identity': 'ga4_reporting_identity', 'report_type': 'explore_closed_ordered_funnel', 'timezone': 'Asia/Taipei', 'funnel_definition': dict(adapter.FUNNEL_DEFINITION)},
            'columns': dict(zip((*engine.DIMS, 'step', 'active_users'), ('Campaign', 'Source', 'Medium', 'Content', 'Landing', 'Device', 'Step', 'Active users'))),
            'steps': dict(zip(engine.FUNNEL, ('1. entry', '2. tool', '3. generate'))),
            'scope': 'first_touch_session_dimensions', 'device_scope': 'first_touch', 'sequence': 'closed_ordered', 'deduplicated_period': 'full_period',
            'complete_through': '2026-12-31', 'ga4_property_timezone': 'Asia/Taipei', 'feature_baseline_sha': '4d7bc1a3', 'serving_deployment_sha': 'aaaaaaaa',
            'deployment_receipt': {'serving_sha': 'aaaaaaaa', 'baseline_ancestor_verified': True, 'status': 'success', 'run_id': '1', 'pages_deployment_id': '2', 'pages_success_at': '2026-12-24T03:53:20Z', 'stable_cutover_at': '2026-12-24T04:00:00Z', 'stable_cutover_verified': True, 'serving_interval_end': '2027-01-09T00:00:00Z', 'serving_interval_end_verified': True}}


class AdapterTests(unittest.TestCase):
    def convert(self, text=CSV, m=None):
        return adapter.convert(text, meta() if m is None else m, 'csv')

    def cli(self, data=CSV, m=None, check=None, extra=()):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d)
            (p/'export').write_text(data, encoding='utf-8')
            (p/'meta').write_text(json.dumps(meta() if m is None else m), encoding='utf-8')
            args = [sys.executable, '-B', str(ROOT/'tools/ga4_export_adapter.py'), '--input', str(p/'export'), '--metadata', str(p/'meta'), '--format', 'csv']
            if check is not None:
                (p/'check').write_text(json.dumps(check), encoding='utf-8')
                args += ['--cross-check', str(p/'check')]
            return subprocess.run(args + list(extra), capture_output=True, env={**os.environ, 'PYTHONDONTWRITEBYTECODE':'1'})

    def test_funnel_and_fingerprint(self):
        data, digest = self.convert()
        self.assertEqual(data['records'][0]['users'], {'entry':200, 'tool':100, 'generate':50})
        self.assertEqual(len(digest), 64)
        self.assertEqual(engine.build(data)['groups'][0]['ratios']['tool_per_entry']['ratio'], .5)

    def test_bom_preamble(self):
        self.assertEqual(self.convert('\ufeff# preamble\n'+CSV)[0], self.convert()[0])

    def test_preamble_period_mismatch(self):
        with self.assertRaises(ValueError): self.convert('# Start date: 20261224\n'+CSV)

    def test_mapping_changes_fingerprint(self):
        m=meta(); m['scope']=None
        self.assertNotEqual(self.convert()[1], self.convert(m=m)[1])

    def test_json_export(self):
        import csv, io
        rows = list(csv.DictReader(io.StringIO('\n'.join(line for line in CSV.splitlines() if not line.startswith('#')))))
        self.assertEqual(adapter.convert(json.dumps(rows), meta(), 'json')[0], self.convert()[0])

    def test_fingerprint_mismatch(self):
        m=meta(); m['expected_sha256']='0'*64
        with self.assertRaises(ValueError): self.convert(m=m)

    def test_reject_event_totals(self):
        m=meta(); m['query']['report_type']='event_totals'
        with self.assertRaises(ValueError): self.convert(m=m)

    def test_reject_runreport(self):
        m=meta(); m['query']['report_type']='runReport'
        with self.assertRaises(ValueError): self.convert(m=m)

    def test_missing_scope_unknown(self):
        m=meta(); del m['scope']
        self.assertIn('SOURCE_SCOPE_UNKNOWN', engine.build(self.convert(m=m)[0])['unknown'])

    def test_wrong_funnel_definition_unknown(self):
        m=meta(); m['query']['funnel_definition']['tool_event']='tool_start'
        report=engine.build(self.convert(m=m)[0], True)
        self.assertIn('FUNNEL_PERIOD_OR_SEQUENCE_UNKNOWN', report['unknown'])
        self.assertEqual(report['groups'], [])

    def test_public_minimum_preserved(self):
        m=meta(); m['public_minimum']=150
        p=self.cli(m=m,extra=['--public-safe'])
        self.assertEqual(json.loads(p.stdout)['results'][0]['tool_per_entry']['status'], 'INSUFFICIENT_SAMPLE')
        self.assertIsNone(json.loads(p.stdout)['results'][0]['tool_per_entry']['ratio'])

    def test_missing_timezone_unknown(self):
        m=meta(); del m['ga4_property_timezone']
        self.assertIn('DEPLOYMENT_EVIDENCE_UNKNOWN', engine.build(self.convert(m=m)[0])['unknown'])

    def test_missing_receipt_unknown(self):
        m=meta(); del m['deployment_receipt']
        self.assertIn('DEPLOYMENT_EVIDENCE_UNKNOWN', engine.build(self.convert(m=m)[0])['unknown'])

    def test_test_campaign_excluded(self):
        text = CSV.replace('synthetic,facebook', '202612_ga4_verify,facebook')
        self.assertEqual(self.convert(text)[0]['records'], [])

    def test_schema_missing_column_rejected(self):
        with self.assertRaises(ValueError): self.convert(CSV.replace('Active users', 'Event count'))

    def test_event_count_false_mapping_rejected(self):
        m=meta(); m['columns']['active_users']='Event count'
        with self.assertRaises(ValueError): self.convert(CSV.replace('Active users', 'Event count'), m)

    def test_missing_field_unknown(self):
        p=self.cli(data=CSV.replace('Active users', 'Missing metric'),check={'entry':200,'tool':100,'generate':50})
        obj=json.loads(p.stdout)
        self.assertEqual(obj['records'], [])
        self.assertIn('UNKNOWN_MISSING_FIELDS', obj['intake']['unknown'])
        self.assertEqual(set(obj['intake']['cross_check'].values()), {'UNKNOWN'})

    def test_blank_dimension_unknown(self):
        p=self.cli(data=CSV.replace(',mobile,', ',,'))
        self.assertIn('UNKNOWN_MISSING_FIELDS', json.loads(p.stdout)['intake']['unknown'])

    def test_fixed_dimensions(self):
        m=meta(); del m['columns']['device']; m['fixed_dimensions']={'device':'mobile'}
        m['fixed_dimensions_verified']=True; m['query']['filters']['fixed_dimensions']={'device':'mobile'}
        self.assertEqual(self.convert(m=m)[0]['records'][0]['dimensions']['device'], 'mobile')
        m['fixed_dimensions_verified']=False
        with self.assertRaises(ValueError): self.convert(m=m)

    def test_duplicate_json_key_rejected(self):
        with self.assertRaises(ValueError): adapter.unique_json('{"x":1,"x":2}')

    def test_csv_quoted_newline_preserved(self):
        text=CSV.replace('synthetic,facebook', '"synthetic\n#literal",facebook')
        self.assertEqual(self.convert(text)[0]['records'][0]['dimensions']['campaign'], 'synthetic\n#literal')

    def test_d7_maturity(self):
        m=meta(); q=m['query']; q.update(report_type='explore_cohort', report_identity='ga4_device_based', period_end='2026-12-25', extract_start='2026-12-25', extract_end='2027-01-01')
        m['complete_through']='2027-01-01'
        m['columns'].pop('step'); m['columns'].pop('active_users'); m['columns'].update(cohort_users='Day 0 active users',return_users='Day 7 active users',acquisition_date='Acquisition date')
        m['cohort_definition']={'acquisition':'first_touch','granularity':'daily','calculation':'standard','identity':'ga4_device_based','return_condition':'page_view','coverage_complete':True}
        text='# Start date: 20261225\n# End date: 20270101\nCampaign,Source,Medium,Content,Landing,Device,Acquisition date,Day 0 active users,Day 7 active users\nsynthetic,facebook,group,demo,/,mobile,2026-12-25,100,30\n'
        data,_=self.convert(text,m)
        self.assertEqual(engine.build(data)['groups'][0]['result']['ratio'], .3)
        with self.assertRaises(ValueError): self.convert(text.replace('2026-12-25,100','2026-12-26,100'),m)
        with self.assertRaises(ValueError): self.convert(text.replace('20270101','20261231'),m)
        q['extract_end']='2026-12-31'
        data,_=self.convert(text.replace('20270101','20261231').replace(',100,30',',100,'),m)
        self.assertEqual(engine.build(data)['groups'][0]['result']['status'],'IMMATURE')

    def test_mismatch_does_not_overwrite_output(self):
        with tempfile.TemporaryDirectory() as d:
            target=Path(d)/'out'; target.write_text('untouched')
            p=self.cli(check={'entry':200,'tool':99,'generate':50},extra=['--output',str(target)])
            self.assertEqual(p.returncode,1); self.assertEqual(target.read_text(),'untouched')
            self.assertNotIn(b'ratio',p.stdout); self.assertNotIn(b'synthetic',p.stdout)

    def test_output_exclusive_and_input_preserved(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            source, metadata, target = root / 'export', root / 'meta', root / 'out'
            source.write_text(CSV, encoding='utf-8')
            metadata.write_text(json.dumps(meta()), encoding='utf-8')
            cmd = [sys.executable, '-B', str(ROOT / 'tools/ga4_export_adapter.py'),
                   '--input', str(source), '--metadata', str(metadata), '--format', 'csv', '--output']
            original = source.read_bytes()
            for output in (str(source), 'export'):
                result = subprocess.run(cmd + [output], cwd=root, capture_output=True)
                self.assertEqual(result.returncode, 1)
                self.assertEqual(result.stdout, b'')
                self.assertEqual(result.stderr.splitlines(), [b'OUTPUT_MATCHES_INPUT'])
                self.assertEqual(source.read_bytes(), original)
            target.write_bytes(b'keep')
            result = subprocess.run(cmd + [str(target)], capture_output=True)
            self.assertEqual(result.returncode, 1)
            self.assertEqual(result.stdout, b'')
            self.assertEqual(result.stderr.splitlines(), [b'OUTPUT_EXISTS'])
            self.assertEqual(target.read_bytes(), b'keep')
            target.unlink()
            result = subprocess.run(cmd + [str(target)], capture_output=True)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertIn('records', json.loads(target.read_text(encoding='utf-8')))

    def test_partial_output_removed_on_write_or_close_failure(self):
        with tempfile.TemporaryDirectory() as d:
            target = Path(d) / 'out'
            original_open = Path.open
            for failure in ('write', 'close'):
                class FailingStream:
                    def __init__(self, stream):
                        self.stream = stream
                    def __enter__(self):
                        return self
                    def write(self, data):
                        self.stream.write(data[:3])
                        if failure == 'write':
                            raise OSError('write failure')
                    def __exit__(self, *args):
                        self.stream.close()
                        if failure == 'close':
                            raise OSError('close failure')
                def failing_open(path, mode):
                    return FailingStream(original_open(path, mode))
                with self.subTest(failure=failure), mock.patch.object(Path, 'open', failing_open):
                    with self.assertRaises(OSError):
                        adapter.write_output(target, b'content')
                self.assertFalse(target.exists())
                adapter.write_output(target, b'retry')
                self.assertEqual(target.read_bytes(), b'retry')
                target.unlink()

    def test_schema_duplicate_step_rejected(self):
        with self.assertRaises(ValueError): self.convert(CSV.replace('2. tool', '1. entry'))

    def test_schema_comma_number_rejected(self):
        with self.assertRaises(ValueError): self.convert(CSV.replace(',200', ',"1,200"'))

    def test_error_masking(self):
        p=self.cli(data='private_secret')
        self.assertNotEqual(p.returncode, 0); self.assertNotIn(b'private_secret', p.stdout+p.stderr)

    def test_cli_crosscheck_and_replay(self):
        check={'entry':200,'tool':100,'generate':50}
        a=self.cli(check=check); b=self.cli(check=check)
        self.assertEqual(a.returncode, 0); self.assertEqual(a.stdout, b.stdout)
        data=json.loads(a.stdout)
        self.assertEqual(list(data['intake']['cross_check'].values()), ['MATCH']*3)
        with tempfile.TemporaryDirectory() as d:
            f=Path(d)/'input.json'; f.write_bytes(a.stdout)
            p=subprocess.run([sys.executable,'-B',str(ROOT/'tools/growth_weekly_report.py'),'--input',str(f),'--format','json','--public-safe'], capture_output=True)
            self.assertEqual(p.returncode, 0)
            self.assertEqual(json.loads(p.stdout)['groups'][0]['ratios']['tool_per_entry']['ratio'], .5)

    def test_utf8_output_file(self):
        with tempfile.TemporaryDirectory() as d:
            target=Path(d)/'result.json'
            p=self.cli(extra=['--output',str(target)])
            self.assertEqual(p.returncode, 0); self.assertEqual(p.stdout, b'')
            self.assertEqual(json.loads(target.read_text(encoding='utf-8'))['records'][0]['users']['entry'], 200)

    def test_public_safe_no_counts_and_mismatch(self):
        p=self.cli(check={'entry':200,'tool':99,'generate':50},extra=['--public-safe'])
        self.assertEqual(p.returncode, 1)
        self.assertEqual(json.loads(p.stdout)['cross_check']['tool'], 'MISMATCH')
        self.assertNotIn(b'200', p.stdout); self.assertNotIn(b'99', p.stdout)

    def test_small_sample_suppressed(self):
        p=self.cli(data=CSV.replace(',200', ',30').replace(',100', ',10').replace(',50', ',5'),extra=['--public-safe'])
        self.assertEqual(json.loads(p.stdout)['results'][0]['tool_per_entry']['status'], 'INSUFFICIENT_SAMPLE')
        self.assertIsNone(json.loads(p.stdout)['results'][0]['tool_per_entry']['ratio'])


if __name__ == '__main__':
    unittest.main()
