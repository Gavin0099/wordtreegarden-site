import copy
import json
import os
from pathlib import Path
import subprocess
import sys
import unittest
from unittest import mock

from tools.growth_weekly_report import build

FIXTURE = Path(__file__).parent / 'fixtures' / 'growth_weekly_report_fixtures.json'

class GrowthReportTests(unittest.TestCase):
    def setUp(self):
        self.data = json.loads(FIXTURE.read_text(encoding='utf-8'))

    def test_positive(self):
        report = build(self.data)
        self.assertEqual(report['feature_baseline_sha'], '4d7bc1a3')
        self.assertEqual(report['serving_deployment_sha'], 'd5e1f32c')
        self.assertEqual(report['ga4_property_timezone'], 'Asia/Taipei')
        self.assertEqual(report['first_eligible_full_day'], '2026-12-25')
        self.assertEqual(report['unknown'], [])
        f = next(x for x in report['groups'] if x['kind'] == 'ordered_funnel_users')
        self.assertEqual(f['ratios']['tool_per_entry']['ratio'], .5)
        self.assertTrue(all(x['status'] == 'OK' for x in f['ratios'].values()))
        c = next(x for x in report['groups'] if x['kind'] == 'd7_cohort')
        self.assertEqual(c['result']['ratio'], .3)
        self.assertEqual(c['result']['status'], 'OK')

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

    def test_deployment_evidence_missing_or_mismatched(self):
        for field in ('deployment_receipt', 'ga4_property_timezone'):
            data = copy.deepcopy(self.data); del data[field]
            self.assertIn('DEPLOYMENT_EVIDENCE_UNKNOWN', build(data)['unknown'])
            self.assertEqual(build(data)['groups'], [])
        for field, value in [('serving_sha', 'deadbeef'), ('baseline_ancestor_verified', False), ('stable_cutover_verified', False), ('serving_interval_end_verified', False), ('status', 'failure'), ('run_id', '')]:
            data = copy.deepcopy(self.data); data['deployment_receipt'][field] = value
            self.assertIn('DEPLOYMENT_EVIDENCE_UNKNOWN', build(data)['unknown'])
        data = copy.deepcopy(self.data); del data['deployment_receipt']['stable_cutover_at']
        self.assertIn('DEPLOYMENT_EVIDENCE_UNKNOWN', build(data)['unknown'])
        self.assertEqual(build(data)['first_eligible_full_day'], 'UNKNOWN')

    def test_replaced_historical_receipt_does_not_cover_next_day(self):
        self.data['serving_deployment_sha'] = '4d7bc1a3'
        receipt = self.data['deployment_receipt']
        receipt.update(serving_sha='4d7bc1a3', run_id='51484954340', pages_deployment_id='8809233531', pages_success_at='2026-12-24T02:06:08Z', stable_cutover_at='2026-12-24T02:06:08Z', serving_interval_end='2026-12-24T03:53:22Z')
        report = build(self.data)
        self.assertIn('DEPLOYMENT_COVERAGE_UNKNOWN', report['unknown'])
        self.assertEqual(report['groups'], [])
        self.assertEqual(report['first_eligible_full_day'], 'UNKNOWN')

    def test_future_deployment_and_timezone_boundary(self):
        self.data['serving_deployment_sha'] = self.data['deployment_receipt']['serving_sha'] = 'abcdef12'
        self.data['deployment_receipt']['stable_cutover_at'] = '2026-12-24T16:00:00Z'  # local midnight
        self.assertEqual(len(build(self.data)['groups']), 2)
        self.data['deployment_receipt']['stable_cutover_at'] = '2026-12-24T16:00:01Z'
        self.assertIn('DEPLOYMENT_COVERAGE_UNKNOWN', build(self.data)['unknown'])
        self.data['ga4_property_timezone'] = 'invalid/timezone'
        self.assertIn('DEPLOYMENT_EVIDENCE_UNKNOWN', build(self.data)['unknown'])

    def test_end_of_serving_interval_covers_day_seven(self):
        self.data['deployment_receipt']['serving_interval_end'] = '2027-01-01T16:00:00Z'
        self.assertEqual(len(build(self.data)['groups']), 2)
        self.data['deployment_receipt']['serving_interval_end'] = '2027-01-01T15:59:59Z'
        self.assertIn('DEPLOYMENT_COVERAGE_UNKNOWN', build(self.data)['unknown'])
        self.assertEqual(len(build(self.data)['groups']), 1)

    def test_cohort_pair_invariants_and_public(self):
        x = copy.deepcopy(self.data['records'][1]); x['return_condition'] = 'any_event'
        self.data['records'].append(x)
        for cohort, returned in [(120, 20), (120, 40), (100, 20)]:
            x['cohort_users'], x['return_users'] = cohort, returned
            for public in (False, True):
                with self.assertRaises(ValueError): build(self.data, public)
        x['cohort_users'], x['return_users'] = 100, 40
        self.assertEqual(len([r for r in build(self.data, True)['groups'] if r['kind'] == 'd7_cohort']), 2)
        self.data['records'].reverse()
        self.assertEqual(len([r for r in build(self.data, True)['groups'] if r['kind'] == 'd7_cohort']), 2)
        x['return_users'] = 20
        with self.assertRaisesRegex(ValueError, 'D7_COHORT_INCONSISTENT'):
            build(self.data, True)

    def test_immature(self):
        self.data['complete_through'] = '2026-12-31'
        self.data['deployment_receipt']['serving_interval_end'] = '2027-01-01T00:00:00Z'
        self.assertIn('IMMATURE', build(self.data)['unknown'])

    def test_invalid_deployment_metadata_redacted(self):
        self.data['serving_deployment_sha'] = 'PRIVATE_SECRET'
        self.data['feature_baseline_sha'] = 'PRIVATE_SECRET'
        self.data['deployment_receipt']['pages_success_at'] = 'PRIVATE_SECRET'
        self.assertNotIn('PRIVATE_SECRET', json.dumps(build(self.data, True)))

    def test_excluded_bad_pair_not_checked(self):
        x = copy.deepcopy(self.data['records'][1]); x['dimensions']['campaign'] = '202612_ga4_verify'
        y = copy.deepcopy(x); y['return_condition'] = 'any_event'; y['return_users'] = 1
        self.data['records'].extend([x, y])
        self.assertNotIn('D7_COHORT_INCONSISTENT', build(self.data)['unknown'])

    def test_maturity_boundary(self):
        self.data['complete_through'] = '2027-01-01'
        self.assertNotIn('IMMATURE', build(self.data)['unknown'])

    def test_coverage(self):
        del self.data['records'][1]['coverage_complete']
        self.assertIn('COVERAGE_UNKNOWN', build(self.data)['unknown'])

    def test_mixed_aggregate(self):
        self.data['mixed_version_days'] = ['2026-12-29']
        self.assertIn('MIXED_VERSION_DAY:2026-12-29', build(self.data)['unknown'])
        self.assertEqual(len(build(self.data)['groups']), 0)

    def test_mixed_day_clean_week(self):
        self.data['period_start'] = '2026-12-24'
        self.data['mixed_version_days'] = ['2026-12-24']
        x = copy.deepcopy(self.data['records'][1]); x['start'] = x['end'] = '2026-12-24'
        self.data['records'].append(x)
        report = build(self.data)
        self.assertIn('DEPLOYMENT_COVERAGE_UNKNOWN', report['unknown'])
        self.assertEqual(len(report['groups']), 2)

    def test_first_eligible_day_mixed_is_unknown(self):
        self.data['mixed_version_days'] = ['2026-12-25']
        self.assertEqual(build(self.data)['first_eligible_full_day'], 'UNKNOWN')

    def test_dst_repeated_midnight_fold_boundary(self):
        # America/Havana 2027-11-07 has two local midnights: 04:00Z (fold=0) and 05:00Z (fold=1)
        self.data['ga4_property_timezone'] = 'America/Havana'
        self.data['period_start'] = '2027-11-07'
        self.data['period_end'] = '2027-11-13'
        self.data['complete_through'] = '2027-11-14'
        self.data['deployment_receipt']['pages_success_at'] = '2027-11-07T04:30:00Z'
        self.data['deployment_receipt']['stable_cutover_at'] = '2027-11-07T05:00:00Z'
        self.data['deployment_receipt']['serving_interval_end'] = '2027-11-16T05:00:00Z'
        self.data['records'][0]['start'] = '2027-11-07'
        self.data['records'][0]['end'] = '2027-11-13'
        self.data['records'][1]['start'] = '2027-11-07'
        self.data['records'][1]['end'] = '2027-11-07'
        report = build(self.data)
        self.assertEqual(report['first_eligible_full_day'], '2027-11-08')
        self.assertIn('DEPLOYMENT_COVERAGE_UNKNOWN', report['unknown'])
        # Switching at the first midnight (fold=0, 04:00Z) makes 2027-11-07 the first full day
        self.data['deployment_receipt']['pages_success_at'] = '2027-11-07T03:30:00Z'
        self.data['deployment_receipt']['stable_cutover_at'] = '2027-11-07T04:00:00Z'
        report_first = build(self.data)
        self.assertEqual(report_first['first_eligible_full_day'], '2027-11-07')
        self.assertNotIn('DEPLOYMENT_COVERAGE_UNKNOWN', report_first['unknown'])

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
            for value in (b'4d7bc1a3', b'd5e1f32c', b'2026-12-25', b'Asia/Taipei'):
                self.assertIn(value, a)

    def test_cli_inconsistent_pair_has_fixed_error_and_no_stdout(self):
        from tools import growth_weekly_report
        import io
        x = copy.deepcopy(self.data['records'][1]); x['return_condition'] = 'any_event'; x['return_users'] = 20
        self.data['records'].append(x)
        stdout, stderr = io.StringIO(), io.StringIO()
        with mock.patch.object(sys, 'argv', ['growth_weekly_report.py', '--input', 'ignored', '--public-safe']), \
             mock.patch('builtins.open', mock.mock_open(read_data=json.dumps(self.data))), \
             mock.patch.object(sys, 'stdout', stdout), mock.patch.object(sys, 'stderr', stderr):
            result = growth_weekly_report.main()
        self.assertEqual(result, 1)
        self.assertEqual(stdout.getvalue(), '')
        self.assertEqual(stderr.getvalue(), 'D7_COHORT_INCONSISTENT\n')

    def test_non_full_period(self):
        self.data['records'][0]['start'] = '2026-12-26'
        self.assertIn('FUNNEL_PERIOD_OR_SEQUENCE_UNKNOWN', build(self.data)['unknown'])

    def test_missing_date(self):
        del self.data['records'][0]['start']
        self.assertIn('MISSING_RECORD_DATE', build(self.data)['unknown'])

    def test_root_array(self):
        with self.assertRaises(ValueError): build([])

if __name__ == '__main__': unittest.main()
