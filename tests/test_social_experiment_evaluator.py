import copy
import json
import tempfile
import subprocess
import sys
import unittest
from datetime import datetime, timedelta
from pathlib import Path

from tools import social_experiment_evaluator as app

ROOT = Path(__file__).resolve().parents[1]


class EvaluatorTests(unittest.TestCase):
    def setUp(self):
        self.data = json.loads(app.FIXTURE.read_text(encoding='utf-8'))
        self.registry = json.loads(app.utm.REGISTRY.read_text(encoding='utf-8'))

    def evaluate(self):
        return app.evaluate(self.data, self.registry)

    def mature(self):
        dates = ['2027-01-06', '2027-01-10', '2027-01-20', '2027-01-24']
        for pair_index, (pair, date) in enumerate(zip(self.data['pairs'], dates)):
            for index, arm in enumerate(pair['arms']):
                order = index if pair_index % 2 == 0 else 1 - index
                start = datetime.fromisoformat(date + 'T20:30:00+08:00') + timedelta(days=order * 7)
                arm['published_at'] = start.isoformat()
                arm['actual_url'] = arm['url']
                arm['contamination'] = False
                event = 'reading_complete' if arm['landing'] == '/reading/library/' else 'tool_generate'
                for days in (1, 7, 28):
                    arm['windows']['D' + str(days)] = {'start': arm['published_at'], 'end': (start + timedelta(days=days)).isoformat(), 'source_complete': True, 'deduplication': 'one_success_per_session', 'reach_metric': 'unique_reach', 'event': event, 'metrics': {'unique_reach': 200, 'sessions': 50, 'valid_uses': 20 if index == 0 else 10, 'views': 300}}

    def test_four_drafts_pass_but_are_inconclusive(self):
        report = self.evaluate()
        self.assertEqual(report['status'], 'PASS')
        self.assertEqual(len(report['pairs']), 4)
        self.assertEqual(report['decision'], 'INCONCLUSIVE')

    def test_mature_four_pairs_direction_and_final(self):
        self.mature()
        result = self.evaluate()
        self.assertEqual(result['decision'], '下一輪候選: body')
        d1 = result['pairs'][0]['windows']['D1']
        self.assertEqual(d1['status'], 'COMPARABLE')
        self.assertNotIn('direction', d1)

    def test_one_opposite_prevents_final(self):
        self.mature()
        for arm in self.data['pairs'][0]['arms']:
            arm['windows']['D28']['metrics']['valid_uses'] = 1 if arm['placement'] == 'body' else 10
        self.assertEqual(self.evaluate()['decision'], 'INCONCLUSIVE')

    def test_unequal_copy_rejected(self):
        self.data['pairs'][0]['arms'][0]['copy'] = 'different'
        with self.assertRaises(ValueError): self.evaluate()

    def test_null_window_remains_inconclusive(self):
        self.data['pairs'][0]['arms'][0]['windows']['D1'] = None
        self.assertEqual(self.evaluate()['pairs'][0]['windows']['D1']['status'], 'INCONCLUSIVE')

    def test_d7_precise_boundary(self):
        self.mature()
        self.data['as_of'] = '2027-01-20T20:29:59+08:00'
        self.assertEqual(self.evaluate()['pairs'][0]['windows']['D7']['status'], 'INCONCLUSIVE')
        self.data['as_of'] = '2027-01-20T20:30:00+08:00'
        self.assertEqual(self.evaluate()['pairs'][0]['windows']['D7']['status'], 'COMPARABLE')

    def test_views_cannot_be_labelled_reach(self):
        self.mature()
        self.data['pairs'][0]['arms'][0]['windows']['D7']['reach_metric'] = 'views'
        with self.assertRaises(ValueError): self.evaluate()

    def test_low_sample_and_zero_denominator(self):
        self.mature()
        self.data['pairs'][0]['arms'][0]['windows']['D7']['metrics']['sessions'] = 0
        self.data['pairs'][0]['arms'][0]['windows']['D7']['metrics']['valid_uses'] = 0
        self.assertIn('零分母', self.evaluate()['pairs'][0]['windows']['D7']['reasons'])
        self.data['pairs'][0]['arms'][0]['windows']['D7']['metrics']['sessions'] = 19
        self.assertIn('樣本不足', self.evaluate()['pairs'][0]['windows']['D7']['reasons'])

    def test_bait_and_fake_source_rejected(self):
        for arm in self.data['pairs'][0]['arms']: arm['copy'] = '留言抽獎'
        with self.assertRaises(ValueError): self.evaluate()
        self.setUp(); self.data['pairs'][0]['arms'][0]['fake_engagement'] = True
        with self.assertRaises(ValueError): self.evaluate()
        self.setUp()
        for arm in self.data['pairs'][0]['arms']: arm['cta'] = '留言抽獎'
        with self.assertRaises(ValueError): self.evaluate()
        self.setUp()
        for arm in self.data['pairs'][0]['arms']: arm['cta'] = '留言 +1'
        with self.assertRaises(ValueError): self.evaluate()

    def test_non_follower_reach_cannot_exceed_unique_reach(self):
        self.mature()
        self.data['pairs'][0]['arms'][0]['windows']['D7']['metrics']['non_follower_reach'] = 201
        with self.assertRaises(ValueError):
            self.evaluate()

    def test_duplicate_id_and_invalid_url(self):
        self.data['pairs'][0]['arms'][1]['post_id'] = self.data['pairs'][0]['arms'][0]['post_id']
        with self.assertRaises(ValueError): self.evaluate()
        self.setUp(); self.data['pairs'][0]['arms'][0]['url'] = 'https://invalid.example/'
        with self.assertRaises(ValueError): self.evaluate()

    def test_link_in_wrong_location_rejected(self):
        self.data['pairs'][0]['arms'][0]['first_comment_url'] = self.data['pairs'][0]['arms'][0]['url']
        with self.assertRaises(ValueError): self.evaluate()

    def test_pollution_prevents_comparison(self):
        self.mature(); self.data['pairs'][0]['arms'][0]['contamination'] = True
        self.assertEqual(self.evaluate()['pairs'][0]['windows']['D28']['status'], 'INCONCLUSIVE')

    def test_comment_extra_links_and_bait_rejected(self):
        for text in ('回覆 +1 拿連結', '參考 https://example.com', '[參考](https://example.com)',
                     '更多資訊 example.io', 'ftp://example.io/file', '[連結](relative/path)'):
            self.data['pairs'][0]['arms'][1]['comment'] = text
            with self.subTest(text=text), self.assertRaises(ValueError): self.evaluate()
        self.data['pairs'][0]['arms'][1]['comment'] = ''
        self.data['pairs'][0]['arms'][0]['comment'] = '額外說明'
        with self.assertRaises(ValueError): self.evaluate()

    def test_cli_never_echoes_invalid_input(self):
        sentinel = 'SYNTHETIC_SENTINEL_GE07'
        cases = []
        for field in ('as_of', 'published_at', 'start', 'end'):
            data = copy.deepcopy(self.data)
            if field == 'as_of': data[field] = sentinel
            elif field == 'published_at': data['pairs'][0]['arms'][0][field] = sentinel
            else:
                arm = data['pairs'][0]['arms'][0]
                arm['published_at'] = '2027-01-06T20:30:00+08:00'
                arm['windows']['D1'] = {'start': arm['published_at'], 'end': '2027-01-07T20:30:00+08:00', 'metrics': {}}
                arm['windows']['D1'][field] = sentinel
            cases.append((json.dumps(data), field))
        data = copy.deepcopy(self.data); data['as_of'] = 123
        cases.append((json.dumps(data), 'as_of'))
        data = copy.deepcopy(self.data); arm = data['pairs'][0]['arms'][0]
        arm['published_at'] = '9999-12-31T20:30:00+08:00'; arm['windows']['D1'] = {}
        cases.append((json.dumps(data), 'published_at'))
        cases.append(('{"' + sentinel, 'input'))
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'input.json'
            for raw, field in cases:
                path.write_text(raw, encoding='utf-8')
                result = subprocess.run([sys.executable, str(ROOT / 'tools/social_experiment_evaluator.py'), '--input', str(path)], capture_output=True, text=True, encoding='utf-8')
                self.assertNotEqual(result.returncode, 0)
                self.assertNotIn(sentinel, result.stdout + result.stderr)
                self.assertEqual(json.loads(result.stderr), {'status':'ERROR', 'error':'INVALID_INPUT', 'field':field})
        result = subprocess.run([sys.executable, str(ROOT / 'tools/social_experiment_evaluator.py'), '--dry-run', '--format', sentinel], capture_output=True, text=True, encoding='utf-8')
        self.assertNotIn(sentinel, result.stdout + result.stderr)
        self.assertEqual(json.loads(result.stderr)['field'], 'arguments')

    def test_cli_both_commands_deterministic(self):
        for flag in (['--dry-run'], ['--input', str(app.FIXTURE)]):
            for fmt in ('json', 'markdown'):
                cmd = [sys.executable, str(ROOT / 'tools/social_experiment_evaluator.py'), *flag, '--format', fmt]
                first = subprocess.run(cmd, capture_output=True, cwd=ROOT)
                second = subprocess.run(cmd, capture_output=True, cwd=ROOT)
                self.assertEqual(first.returncode, 0, first.stderr)
                self.assertEqual(first.stdout, second.stdout)


if __name__ == '__main__':
    unittest.main()
