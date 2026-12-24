"""離線檢查 GE-06 草稿的一致性與網址白名單。"""
import json
import re
import subprocess
import sys
import unicodedata
import unittest
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit

from tools import social_experiment_evaluator as evaluator

ROOT = Path(__file__).resolve().parents[1]
PACKETS = ROOT / 'docs/growth/content-packets'
MANIFEST = PACKETS / 'packet-manifest.json'
PUBLIC_TOOLS = {
    '/tools/chinese-worksheet/', '/tools/chinese-exam/',
    '/tools/english-dictation/', '/tools/english-spelling/', '/tools/english-story-exam/',
}
TRAINER_ISSUE = '/Gavin0099/english-vocab-trainer/issues/551'
ISSUE_RECEIPTS = {
    '', 'issuecomment-7765992138', 'issuecomment-7982130488', 'issuecomment-7989439982',
    'issuecomment-7990283138', 'issuecomment-7990468556',
}
URL_PATTERN = re.compile(r'(?:https?://|www\.)[^\s)"<>]+', re.IGNORECASE)
FORBIDDEN = re.compile(
    r'[A-Z][12]\d{8}(?!\d)|(?<!\d)(?:\+?886[ -]?9|09)(?:[ -]?\d){8}(?!\d)|'
    r'[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}|'
    r'(?:姓名|電話|住址|身分證號|家庭\s*ID)\s*:\s*[\w+]|'
    r'(?:留言|回覆)\s*(?:\+\s*1|領取|抽獎|拿連結)|'
    r'(?:按讚|分享|標記|追蹤).{0,10}(?:抽獎|送給你|領取|拿連結)|'
    r'標記.{0,6}(?:好友|朋友)|私訊.{0,8}(?:領取|拿連結)',
    re.IGNORECASE,
)


class ContentPacketsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.manifest = json.loads(MANIFEST.read_text(encoding='utf-8'))
        cls.packets = cls.manifest['packets']
        cls.markdown = {
            entry['file']: (PACKETS / entry['file']).read_text(encoding='utf-8')
            for entry in cls.packets
        }

    def test_holds_and_packet_identity(self):
        self.assertIs(self.manifest['publish_hold'], True)
        self.assertEqual(self.manifest['status'], 'draft')
        self.assertEqual(self.manifest['slice'], 'GE-06')
        self.assertEqual(len(self.packets), 2)
        self.assertEqual({p['role'] for p in self.packets}, {'primary', 'backup'})
        self.assertEqual(len({p['id'] for p in self.packets}), 2)
        for packet in self.packets:
            self.assertEqual(packet['status'], 'draft')
            self.assertIs(packet['publish_hold'], True)
            self.assertIn('#551', packet['owner'])
            self.assertTrue(packet['title'])
            self.assertEqual(packet['handoff']['status'], 'ready_for_review')
            self.assertEqual(packet['handoff']['owner_approval'], 'pending')
            self.assertEqual(packet['handoff']['rendered_assets'], 'not_included')
            self.assertTrue(packet['handoff']['reuse'])
            self.assertEqual(packet['qa']['public_guest_preview'], 'verified')
            self.assertEqual(packet['qa']['education'], 'pending_review')
            self.assertEqual(packet['qa']['asset_rights'], 'unknown')
            self.assertEqual(packet['qa']['final_visual_audio'], 'unknown')
            self.assertEqual(packet['qa']['device_print'], 'not_evaluated')
            self.assertIn('`draft` · `publish_hold=true`', self.markdown[packet['file']])

    def test_required_sections_and_windows(self):
        required = {
            'packet-01-zh-exam-review.md': [
                'Brief', 'Day 1 Reel', 'Day 3/4', '貼文文案與候選 UTM', '首則留言',
                'QA、權利', '量測計畫', 'Muse 交接',
            ],
            'packet-02-en-daily-review.md': ['Brief', 'Day 1 Reel', 'Day 3/4', '貼文文案', '首則留言', 'QA、量測'],
        }
        self.assertEqual({p['file'] for p in self.packets}, set(required))
        for filename, body in self.markdown.items():
            headings = re.findall(r'^## (?:[0-9]+\. )?(.+)$', body, re.MULTILINE)
            for section in required[filename]:
                with self.subTest(file=filename, section=section):
                    self.assertTrue(any(section in title for title in headings))
            for item in ('D1', 'D7', 'D28', 'tool_start', 'tool_generate', 'print_request', 'Owner', 'PUBLISH HOLD'):
                with self.subTest(file=filename, item=item):
                    self.assertIn(item, body)
            self.assertRegex(body, r'(?m)^## .*貼文文案.*\n\n> [^\n]+？$')

    def test_draft_urls_match_manifest_and_offline_builder(self):
        self.assertEqual(sum(len(p['utm_candidates']) for p in self.packets), 5)
        for packet in self.packets:
            body = self.markdown[packet['file']]
            found = {url for url in URL_PATTERN.findall(body) if urlsplit(url).query}
            entries = packet['utm_candidates']
            self.assertCountEqual(found, [entry['url'] for entry in entries])
            for entry in entries:
                self.assertEqual(entry['status'], 'draft')
                url = entry['url']
                parts = urlsplit(url)
                query = parse_qs(parts.query, strict_parsing=True)
                self.assertEqual(parts.netloc, 'wordtreegarden.com')
                self.assertEqual(query['utm_source'], ['facebook'])
                self.assertEqual(query['utm_medium'], ['social'])
                command = [sys.executable, str(ROOT / 'tools/utm_registry.py'), 'build', '--dry-run',
                           '--path', parts.path, '--source', query['utm_source'][0],
                           '--medium', query['utm_medium'][0], '--campaign', query['utm_campaign'][0],
                           '--content', query['utm_content'][0]]
                result = subprocess.run(command, cwd=ROOT, capture_output=True, text=True, check=True)
                self.assertEqual(json.loads(result.stdout), {'status': 'candidate', 'url': url})

    def test_zh_comparison_keeps_same_landing(self):
        entries = next(p['utm_candidates'] for p in self.packets if p['role'] == 'primary')
        urls = [entry['url'] for entry in entries]
        self.assertEqual({urlsplit(u).path for u in urls}, {'/tools/chinese-worksheet/'})
        self.assertEqual(
            {entry['placement']: parse_qs(urlsplit(entry['url']).query)['utm_content'][0] for entry in entries},
            {'body': 'fb004_body', 'first_comment': 'fb004_comment'},
        )
        self.assertTrue(all(urlsplit(u).query.startswith('openExternalBrowser=1&') for u in urls))

    def test_primary_packet_actual_copy_comment_and_urls_evaluate(self):
        packet = next(p for p in self.packets if p['role'] == 'primary')
        markdown = self.markdown[packet['file']]
        section = markdown.split('## 4. 貼文文案與候選 UTM\n\n', 1)[1].split('\n\n以下是兩種', 1)[0]
        copy = '\n'.join(line[2:] if line.startswith('> ') else '' for line in section.splitlines())
        first_comment = markdown.split('## 5. 首則留言與 FAQ 草稿', 1)[1].split('\n\n| 家長可能會問', 1)[0]
        quote_lines = [line for line in first_comment.splitlines() if line.startswith('>')]
        self.assertEqual(len(quote_lines), 1)
        quote = re.fullmatch(r'> <([^>]+)>', quote_lines[0])
        self.assertIsNotNone(quote)
        data = json.loads(evaluator.FIXTURE.read_text(encoding='utf-8'))
        registry = json.loads(evaluator.utm.REGISTRY.read_text(encoding='utf-8'))
        for arm in data['pairs'][0]['arms']:
            arm['copy'] = copy
            arm['cta'] = copy.split('\n\n')[2]
            placement = 'body' if arm['placement'] == 'body' else 'first_comment'
            url = next(entry['url'] for entry in packet['utm_candidates'] if entry['placement'] == placement)
            self.assertEqual(arm['url'], url)
            arm['comment'] = ''
            if placement == 'first_comment':
                self.assertEqual(arm['first_comment_url'], quote.group(1))
                self.assertEqual(quote.group(1), url)
        self.assertEqual(evaluator.evaluate(data, registry)['status'], 'PASS')

    def test_public_tool_urls_and_obvious_private_data_or_bait(self):
        docs = {
            **self.markdown,
            'README.md': (PACKETS / 'README.md').read_text(encoding='utf-8'),
            MANIFEST.name: MANIFEST.read_text(encoding='utf-8'),
        }
        tool_paths = set()
        for filename, body in docs.items():
            self.assertNotRegex(unicodedata.normalize('NFKC', unquote(body)), FORBIDDEN, filename)
            for url in URL_PATTERN.findall(body):
                with self.subTest(file=filename, url=url):
                    parts = urlsplit(url)
                    self.assertEqual(parts.scheme, 'https')
                    self.assertIn(parts.netloc, {'wordtreegarden.com', 'github.com'})
                    if parts.netloc == 'github.com':
                        self.assertEqual(parts.path, TRAINER_ISSUE)
                        self.assertFalse(parts.query)
                        self.assertIn(parts.fragment, ISSUE_RECEIPTS)
                    else:
                        self.assertIn(parts.path, PUBLIC_TOOLS)
                        self.assertFalse(parts.fragment)
                        tool_paths.add(parts.path)
            if filename.endswith('.md'):
                for target in re.findall(r'\]\((?!https?://)([^)]+)\)', body):
                    self.assertTrue((PACKETS / target.split('#')[0]).is_file(), target)
        self.assertEqual(tool_paths, PUBLIC_TOOLS)


if __name__ == '__main__':
    unittest.main()
