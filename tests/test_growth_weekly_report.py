import copy
import json
import os
from pathlib import Path
import subprocess
import sys
import unittest

from tools.growth_weekly_report import build

FIXTURE = Path(__file__).parent / 'fixtures' / 'growth_weekly_report_fixtures.json'

class GrowthReportTests(unittest.TestCase):
    def setUp(self):
        self.data = json.loads(FIXTURE.read_text(encoding='utf-8'))

    def test_positive(self):
        report = build(self.data)
        f = next(x for x in report['groups'] if x['kind'] == 'ordered_funnel_users')
        self.assertEqual(f['ratios']['tool_per_entry']['ratio'], .5)
        c = next(x for x in report['groups'] if x['kind'] == 'd7_cohort')
        self.assertEqual(c['result']['ratio'], .3)

    def test_missing_dimension(self):
        del self.data['records'][0]['dimensions']['content']
        self.assertIn('MISSING_DIMENSIONS', build(self.data)['unknown'])

    def test_zero_denominator(self):
        self.data['records'][0]['users'] = dict(entry=0, tool=0, generate=0)
        self.assertIn('ZERO_DENOMINATOR', build(self.data)['unknown'])
        f = next(x for x in build(self.data)['groups'] if x['kind'] == 'ordered_funnel_users')
        self.assertEqual(f['ratios']['tool_per_entry'], {'status': 'UNKNOWN', 'ratio': None})

    def test_auxiliary_separate(self):
        x = copy.deepcopy(self.data['records'][1])
        x['return_condition'] = 'any_event'
        x['return_users'] = 40
        self.data['records'].append(x)
        rows = [x for x in build(self.data)['groups'] if x['kind'] == 'd7_cohort']
        self.assertEqual({x['return_condition']: x['result']['ratio'] for x in rows}, {'page_view': .3, 'any_event': .4})

    def test_auxiliary_requires_primary_for_same_day(self):
        x = copy.deepcopy(self.data['records'][1])
        x['start'] = x['end'] = '2026-12-26'
        x['return_condition'] = 'any_event'
        self.data['records'].append(x)
        report = build(self.data)
        self.assertIn('D7_PRIMARY_MISSING', report['unknown'])
        self.assertTrue(any(x.get('start') == '2026-12-26' and x['reason'] == 'D7_PRIMARY_MISSING' for x in report['unknown_details']))

    def test_other_deployment_rejected(self):
        self.data['deployment_sha'] = 'deadbeef'
        with self.assertRaises(ValueError):
            build(self.data)
        self.data['deployment_sha'] = '4d7bc1a3'
        self.data['deployment_time'] = '2026-12-24T01:43:22Z'
        with self.assertRaises(ValueError):
            build(self.data)

    def test_immature(self):
        self.data['complete_through'] = '2026-12-31'
        self.assertIn('IMMATURE', build(self.data)['unknown'])

    def test_maturity_boundary(self):
        self.data['complete_through'] = '2027-01-01'
        self.assertNotIn('IMMATURE', build(self.data)['unknown'])

    def test_coverage(self):
        del self.data['records'][1]['coverage_complete']
        self.assertIn('COVERAGE_UNKNOWN', build(self.data)['unknown'])

    def test_mixed_aggregate(self):
        self.data['mixed_version_days'] = ['2026-12-29']
        self.assertIn('MIXED_VERSION_DAY:2026-12-29', build(self.data)['unknown'])
        self.assertEqual(len(build(self.data)['groups']), 1)

    def test_mixed_day_clean_week(self):
        self.data['period_start'] = '2026-12-24'
        x = copy.deepcopy(self.data['records'][1]); x['start'] = x['end'] = '2026-12-24'
        self.data['records'].append(x)
        report = build(self.data)
        self.assertIn('MIXED_VERSION_DAY:2026-12-24', report['unknown'])
        self.assertEqual(len(report['groups']), 2)

    def test_duplicate_fails(self):
        self.data['records'].append(copy.deepcopy(self.data['records'][0]))
        with self.assertRaises(ValueError): build(self.data)

    def test_event_totals_not_funnel(self):
        self.data['records'][0]['kind'] = 'event_totals'
        self.assertIn('EVENT_TOTALS_NOT_FUNNEL', build(self.data)['unknown'])

    def test_source_identity(self):
        self.data['records'][1]['identity'] = 'ga4_reporting_identity'
        self.assertIn('SOURCE_SCOPE_UNKNOWN', build(self.data)['unknown'])

    def test_channels_separate(self):
        x = copy.deepcopy(self.data['records'][0]); x['dimensions']['session_medium'] = 'social'
        self.data['records'].append(x)
        groups = build(self.data, True)['groups']
        self.assertEqual({x['channel'] for x in groups}, {'facebook/group', 'facebook/social'})

    def test_public_redaction(self):
        self.data['records'][0]['dimensions']['content'] = 'PRIVATE_SECRET'
        self.data['records'][0]['users'] = dict(entry=11, tool=6, generate=3)
        report = build(self.data, True)
        out = json.dumps(report)
        self.assertNotIn('PRIVATE_SECRET', out)
        self.assertNotIn('"users"', out)
        self.assertIn('INSUFFICIENT_SAMPLE', out)
        self.assertNotIn('"ratio": 0.5', out)
        private = next(x for x in build(self.data)['groups'] if x['kind'] == 'ordered_funnel_users')
        self.assertEqual(private['ratios']['tool_per_entry']['status'], 'INSUFFICIENT_SAMPLE')

    def test_test_campaign_excluded(self):
        self.data['records'][0]['dimensions']['campaign'] = '202612_ga4_verify'
        self.assertEqual(len(build(self.data)['groups']), 1)

    def test_replay_cli(self):
        env = dict(os.environ, PYTHONDONTWRITEBYTECODE='1')
        for fmt in ('json', 'markdown'):
            cmd = [sys.executable, 'tools/growth_weekly_report.py', '--input', str(FIXTURE), '--format', fmt, '--public-safe']
            a = subprocess.check_output(cmd, env=env); b = subprocess.check_output(cmd, env=env)
            self.assertEqual(a, b)
            self.assertNotIn(b'"users"', a)

    def test_non_full_period(self):
        self.data['records'][0]['start'] = '2026-12-26'
        self.assertIn('FUNNEL_PERIOD_OR_SEQUENCE_UNKNOWN', build(self.data)['unknown'])

    def test_missing_date(self):
        del self.data['records'][0]['start']
        self.assertIn('MISSING_RECORD_DATE', build(self.data)['unknown'])

    def test_root_array(self):
        with self.assertRaises(ValueError): build([])

if __name__ == '__main__': unittest.main()
