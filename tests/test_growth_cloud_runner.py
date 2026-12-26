import contextlib
import hashlib
import io
import json
import os
import subprocess
import sys
import tempfile
import textwrap
import unittest
from datetime import date, datetime, time
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
import growth_cloud_runner as runner

DAY = '2026-12-25'
FIXTURE = {'facebook': {'followers': 10}, 'threads': {'posts_7d': 1}, 'ga4': {'tool_generate_7d': 2}}
TEMPLATE = ROOT / 'docs/growth/live-ops/CLOUD-RUNNER-TEMPLATE.yml'

class CloudRunnerTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.base = Path(self.temp.name)
        self.out = self.base / 'out'
        self.fixture = self.base / 'fixture.json'
        self.fixture.write_text(json.dumps(FIXTURE), encoding='utf-8')

    def run_cli(self, *args):
        stdout, stderr = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(stdout), contextlib.redirect_stderr(stderr):
            code = runner.main(['--date', DAY, '--out-dir', str(self.out), *args])
        return code, stdout.getvalue(), stderr.getvalue()

    def live(self, *args):
        return self.run_cli('--mode', 'live', *args)

    def offline(self, *args):
        return self.run_cli('--mode', 'offline', '--fixture', str(self.fixture), *args)

    def test_missing_quota_blocks_before_fetch(self):
        with patch.object(runner.connectors, 'fetch_facebook_daily') as fb, patch.object(runner.connectors, 'fetch_threads_daily') as threads, patch.object(runner.connectors, 'fetch_ga4_daily') as ga4:
            code, out, err = self.live()
        for fetch in (fb, threads, ga4):
            fetch.assert_not_called()
        self.assertEqual(code, 3)
        self.assertEqual(json.loads(out)['status'], 'WAIT_OWNER_QUOTA')
        self.assertIn(runner.QUOTA_MESSAGE, err)
        self.assertEqual(json.loads((self.out / f'receipt-{DAY}.json').read_text(encoding='utf-8'))['message'], runner.QUOTA_MESSAGE)

    def test_verified_without_usage_blocks(self):
        self.assertEqual(self.live('--quota-verified')[0], 3)

    def test_usage_without_verification_blocks(self):
        self.assertEqual(self.live('--used-minutes-this-month', '1')[0], 3)

    def test_negative_usage_blocks(self):
        self.assertEqual(self.live('--used-minutes-this-month', '-1', '--quota-verified')[0], 3)

    def test_invalid_usage_blocks(self):
        self.assertEqual(self.live('--used-minutes-this-month', 'unknown', '--quota-verified')[0], 3)

    def test_over_budget_blocks(self):
        self.assertEqual(self.live('--used-minutes-this-month', '151', '--quota-verified')[0], 3)

    def test_boundary_budget_allows_fetch(self):
        with patch.object(runner.connectors, 'fetch_facebook_daily', return_value={'status':'OK'}) as fb, patch.object(runner.connectors, 'fetch_threads_daily', return_value={'status':'OK'}), patch.object(runner.connectors, 'fetch_ga4_daily', return_value={'status':'OK'}):
            self.assertEqual(self.live('--used-minutes-this-month', '150', '--quota-verified')[0], 0)
            fb.assert_called_once()

    def test_offline_fixture_receipt_hash_cost_and_no_write_apis(self):
        code, out, _ = self.offline('--run-id', 'test-run-123')
        self.assertEqual(code, 0)
        r = json.loads(out)
        self.assertEqual(r['status'], 'OK')
        self.assertEqual(r['schema_version'], 'wtg-cloud-receipt-v1')
        self.assertEqual(r['run_id'], 'test-run-123')
        self.assertEqual(set(r['evidence_ref']), {'json', 'md'})
        self.assertEqual({p.name for p in self.out.iterdir()}, {f'daily-brief-{DAY}.json', f'daily-brief-{DAY}.md', f'receipt-{DAY}.json', f'receipt-{DAY}.md'})
        self.assertFalse(r['publish_performed'])
        self.assertFalse(r['write_api_called'])
        self.assertEqual(r['cost_usd_estimate'], round(r['billed_minutes_estimate'] * .006, 4))
        for ref in r['evidence_ref'].values():
            self.assertEqual(hashlib.sha256((self.out / ref['filename']).read_bytes()).hexdigest(), ref['sha256'])

    def test_cost_ceiling_is_independent(self):
        with patch.object(runner.time, 'monotonic', side_effect=[100.0, 160.1]):
            code, out, _ = self.offline()
        self.assertEqual(code, 0)
        receipt = json.loads(out)
        self.assertEqual(receipt['billed_minutes_estimate'], 2)
        self.assertEqual(receipt['cost_usd_estimate'], 0.012)

    def test_github_run_id_default(self):
        with patch.dict(os.environ, {'GITHUB_RUN_ID':'1234567'}):
            code, out, _ = self.offline()
        self.assertEqual(code, 0)
        self.assertEqual(json.loads(out)['run_id'], '1234567')

    def test_completed_dedup_no_refetch_or_rewrite(self):
        self.offline()
        files = {p.name:p.read_bytes() for p in self.out.iterdir()}
        with patch.object(runner.brief, 'synthetic', side_effect=AssertionError):
            code, out, _ = self.offline()
        self.assertEqual(code, 0)
        self.assertTrue(json.loads(out)['dedup_skipped'])
        self.assertEqual(files, {p.name:p.read_bytes() for p in self.out.iterdir()})

    def test_force_runs_again(self):
        self.offline()
        with patch.object(runner.brief, 'synthetic', wraps=runner.brief.synthetic) as synthetic:
            self.assertEqual(self.offline('--force-rerun')[0], 0)
            synthetic.assert_called_once()

    def test_force_still_checks_quota(self):
        with patch.object(runner.connectors, 'fetch_facebook_daily', return_value={'status':'OK'}), patch.object(runner.connectors, 'fetch_threads_daily', return_value={'status':'OK'}), patch.object(runner.connectors, 'fetch_ga4_daily', return_value={'status':'OK'}):
            self.assertEqual(self.live('--quota-verified','--used-minutes-this-month','0')[0], 0)
        before = (self.out / f'receipt-{DAY}.json').read_bytes()
        self.assertEqual(self.live('--force-rerun')[0], 3)
        self.assertEqual(before, (self.out / f'receipt-{DAY}.json').read_bytes())

    def test_completed_live_receipt_does_not_bypass_quota(self):
        with patch.object(runner.connectors, 'fetch_facebook_daily', return_value={'status': 'OK'}), patch.object(runner.connectors, 'fetch_threads_daily', return_value={'status': 'OK'}), patch.object(runner.connectors, 'fetch_ga4_daily', return_value={'status': 'OK'}):
            self.assertEqual(self.live('--quota-verified', '--used-minutes-this-month', '1')[0], 0)
        files = {p.name: p.read_bytes() for p in self.out.iterdir()}
        for args in (
            ('--used-minutes-this-month', '1'),
            ('--quota-verified', '--used-minutes-this-month', '151'),
        ):
            with self.subTest(args=args), patch.object(runner.connectors, 'fetch_facebook_daily') as fetch:
                code, stdout, _ = self.live(*args)
                fetch.assert_not_called()
                self.assertEqual((code, json.loads(stdout)['status']), (3, 'WAIT_OWNER_QUOTA'))
                self.assertEqual(files, {p.name: p.read_bytes() for p in self.out.iterdir()})

    def test_template_quota_denial_precedes_all_github_calls(self):
        template = TEMPLATE.read_text(encoding='utf-8')
        script = textwrap.dedent(template.split("python3 - <<'PY'\n", 1)[1].split('\n          PY', 1)[0])
        env = {
            'REPO': 'Gavin0099/english-vocab-trainer',
            'REF_NAME': 'refs/heads/main',
            'REVIEWED_SHA': 'a' * 40,
            'OPT_IN': 'true',
            'MODE': 'live',
            'EVENT_NAME': 'workflow_dispatch',
            'QUOTA_DATE': DAY,
            'QUOTA_USED': '1',
        }
        for inputs in (
            {'MANUAL_USED': '', 'MANUAL_VERIFIED': 'false'},
            {'MANUAL_USED': '1', 'MANUAL_VERIFIED': 'false'},
            {'MANUAL_USED': '151', 'MANUAL_VERIFIED': 'true'},
        ):
            with self.subTest(inputs=inputs):
                stderr = io.StringIO()
                with patch.dict(os.environ, env | inputs, clear=True), patch('datetime.datetime') as clock, patch.object(subprocess, 'run') as command, contextlib.redirect_stderr(stderr):
                    clock.now.return_value = datetime.combine(date.fromisoformat(DAY), time())
                    with self.assertRaises(SystemExit) as stopped:
                        exec(script, {})
                self.assertEqual(stopped.exception.code, 3)
                self.assertIn('WAIT_OWNER_QUOTA', stderr.getvalue())
                command.assert_not_called()

    def test_public_destination_refused(self):
        code = runner.main(['--date',DAY,'--mode','offline','--out-dir',str(ROOT / 'edu-hub' / 'bad-output'), '--allow-in-repo'])
        self.assertEqual(code, 1)

    def test_repo_destination_refused_without_opt_in(self):
        code = runner.main(['--date', DAY, '--mode', 'offline', '--out-dir', str(ROOT / 'private-test-output')])
        self.assertEqual(code, 1)

    def test_secrets_redacted_and_json_valid(self):
        secret = 'bad_secret_123'
        with patch.dict(os.environ, {'FB_ACCESS_TOKEN':secret}):
            code, stdout, stderr = self.offline('--run-id', 'bad_secret_123')
        self.assertEqual(code, 0)
        json.loads(stdout)
        for value in [stdout, stderr, *(p.read_text(encoding='utf-8') for p in self.out.iterdir())]:
            self.assertNotIn(secret, value)

    def test_existing_lock_not_removed(self):
        self.out.mkdir()
        lock = self.out / ('.growth-' + DAY + '.lock')
        lock.mkdir()
        self.assertEqual(self.offline()[0], 1)
        self.assertTrue(lock.is_dir())

    def test_partial_and_blocked(self):
        self.fixture.write_text(json.dumps({'facebook': {'followers': 1}}), encoding='utf-8')
        code, out, _ = self.offline()
        self.assertEqual((code,json.loads(out)['status']), (2,'PARTIAL'))
        self.fixture.write_text('{}', encoding='utf-8')
        code, out, _ = self.offline('--force-rerun')
        self.assertEqual((code,json.loads(out)['status']), (2,'BLOCKED'))

    def test_live_degraded_sources_are_partial_even_without_full_success(self):
        fb = {'status': 'OK', 'insights_status': 'API_ERROR'}
        threads = {'status': 'OK', 'topic_counts': {'國小國字': None}}
        with patch.object(runner.connectors, 'fetch_facebook_daily', return_value=fb), patch.object(runner.connectors, 'fetch_threads_daily', return_value=threads), patch.object(runner.connectors, 'fetch_ga4_daily', return_value={'status': 'API_ERROR'}):
            code, out, _ = self.live('--quota-verified', '--used-minutes-this-month', '0')
        receipt = json.loads(out)
        self.assertEqual(code, 2)
        self.assertEqual(receipt['status'], 'PARTIAL')
        self.assertEqual(receipt['sources_status'], {'facebook': 'PARTIAL', 'threads': 'PARTIAL', 'ga4': 'API_ERROR'})

    def test_template_guards(self):
        text = TEMPLATE.read_text(encoding='utf-8')
        for part in ('# schedule:', "#   - cron: '45 23 * * *'", 'contents: read', 'issues: write', 'cancel-in-progress: false', 'timeout-minutes: 10', "info.get('private') is not True", "'github-actions[bot]'", "env.get('OPT_IN') != 'true'", "[0-9a-f]{40}", "env.get('QUOTA_DATE') == today", "mode == 'live'", "'--quota-verified'"):
            self.assertIn(part, text)
        self.assertNotIn('upload-artifact@', text)
        self.assertIn('workflow_dispatch:', text)
        self.assertNotRegex(text, r'(?m)^\s{2}schedule:')
        self.assertIn('retention-days: 7', text)
        self.assertIn('${{ secrets.FB_ACCESS_TOKEN }}', text)
        self.assertIn('${{ secrets.THREADS_ACCESS_TOKEN }}', text)
        self.assertIn('${{ secrets.GA4_SERVICE_ACCOUNT_JSON }}', text)
        self.assertIn('os.chmod(sa_path, 0o600)', text)
        self.assertNotRegex(text, r'(?m)^\s+(?:FB_ACCESS_TOKEN|THREADS_ACCESS_TOKEN|GA4_SERVICE_ACCOUNT_JSON):\s*["\']?(?!\$\{\{)[A-Za-z0-9_-]{8,}')

    def test_private_summary_opt_in_and_allowlist(self):
        with tempfile.TemporaryDirectory() as d:
            fix = Path(d) / 'f.json'
            fix.write_text(json.dumps({'facebook': {'followers': 94, 'posts_7d': 4, 'clicks_7d': 12, 'views_7d': 565},
                                       'threads': {'posts_7d': 2},
                                       'ga4': {'tool_generate_7d': 90, 'views_7d': {'/tools/chinese-exam/': 120}}}), encoding='utf-8')
            out_off = Path(d) / 'off'
            rc, stdout, _ = self.run_cli('--date', '2026-12-26', '--out-dir', str(out_off), '--mode', 'offline', '--fixture', str(fix))
            self.assertEqual(rc, 0)
            self.assertNotIn('private_aggregate_signals', json.loads(stdout))
            out_on = Path(d) / 'on'
            rc, stdout, _ = self.run_cli('--date', '2026-12-26', '--out-dir', str(out_on), '--mode', 'offline', '--fixture', str(fix), '--include-private-summary')
            self.assertEqual(rc, 0)
            sig = json.loads(stdout)['private_aggregate_signals']
            self.assertEqual(sig['fb_followers'], 94)
            self.assertEqual(sig['fb_posts_7d'], 4)
            self.assertEqual(sig['threads_posts_7d'], 2)
            self.assertEqual(sig['ga4_tool_generate_7d'], 90)
            self.assertEqual(sig['ga4_views_7d_total'], 120)
            self.assertIsNone(sig['ga4_tool_generate_yesterday'])

    def test_ga4_auth_reason_allowlist_in_diagnostics(self):
        with patch.object(runner.connectors, 'fetch_facebook_daily', return_value={'status': 'OK', 'followers': 1, 'posts_7d': 1}), \
             patch.object(runner.connectors, 'fetch_threads_daily', return_value={'status': 'OK', 'posts_7d': 0}), \
             patch.object(runner.connectors, 'fetch_ga4_daily', return_value={'status': 'AUTH_ERROR', 'auth_reason': 'permission_denied'}):
            code, out, _ = self.live('--quota-verified', '--used-minutes-this-month', '0')
        receipt = json.loads(out)
        self.assertEqual(code, 2)
        self.assertEqual(receipt['sources_diagnostics'], {'ga4': {'auth_reason': 'permission_denied'}})

        with patch.object(runner.connectors, 'fetch_facebook_daily', return_value={'status': 'OK', 'followers': 1, 'posts_7d': 1}), \
             patch.object(runner.connectors, 'fetch_threads_daily', return_value={'status': 'OK', 'posts_7d': 0}), \
             patch.object(runner.connectors, 'fetch_ga4_daily', return_value={'status': 'AUTH_ERROR', 'auth_reason': 'raw secret error message'}):
            code, out, _ = self.live('--quota-verified', '--used-minutes-this-month', '0', '--force-rerun')
        receipt = json.loads(out)
        self.assertEqual(code, 2)
        self.assertNotIn('sources_diagnostics', receipt)

if __name__ == '__main__':
    unittest.main()
