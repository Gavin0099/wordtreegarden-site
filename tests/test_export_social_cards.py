import contextlib
import importlib.util
import io
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / 'tools/export_social_cards.py'
spec = importlib.util.spec_from_file_location('export_social_cards', SCRIPT)
cards = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cards)


class SocialCardsTest(unittest.TestCase):
    def test_canvas_brand_and_footer_spec(self):
        for html in cards.html_cards().values():
            for value in ('width:1080px;height:1350px', '#f8f5eb', '#173c34', '#245348', 'top:1259px', '國小國語', 'wordtreegarden.com'):
                self.assertIn(value, html)

    def test_canonical_logo_and_hero_are_embedded(self):
        html = cards.html_cards()
        logo = cards.uri(ROOT / 'edu-hub/site/assets/brand-mark.svg', 'image/svg+xml')
        self.assertTrue(all(logo in card for card in html.values()))
        self.assertIn(cards.uri(ROOT / 'edu-hub/site/assets/garden-hero.webp', 'image/webp'), html[cards.NAMES[0]])
        self.assertTrue(all('https://' not in card and 'http://' not in card for card in html.values()))

    def test_copy_and_no_fake_controls(self):
        rendered = cards.html_cards()
        self.assertIn('先挑一小組', rendered[cards.NAMES[0]])
        self.assertIn('筆順只看卡住的字', rendered[cards.NAMES[1]])
        self.assertIn('ㄏㄨㄛˇ', rendered[cards.NAMES[1]])
        self.assertIn('ㄌㄧㄣˊ', rendered[cards.NAMES[1]])
        self.assertIn('隔天再自測', rendered[cards.NAMES[2]])
        self.assertIn('學生卷節選（重新排版）', rendered[cards.NAMES[2]])
        for html in rendered.values():
            for forbidden in ('<button', '<a ', '留言', '按讚', '分享給'):
                self.assertNotIn(forbidden, html)

    def test_student_excerpt_has_correct_order_and_no_answers(self):
        html = cards.html_cards()[cards.NAMES[2]]
        fragment = html.split('<div class="question">', 1)[1]
        self.assertLess(fragment.index('>火</div>'), fragment.index('>山</div>'))
        self.assertEqual(fragment.count('class="blank"'), 4)
        self.assertEqual(fragment.count('寫注音'), 2)
        self.assertNotIn('ㄏㄨㄛ', fragment)

    def test_dry_run_is_stable_and_writes_nothing(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / 'does-not-exist'
            cmd = [sys.executable, '-B', str(SCRIPT), '--out', str(out), '--dry-run']
            a = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', check=True)
            b = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', check=True)
            self.assertEqual(a.stdout, b.stdout)
            self.assertEqual(len(json.loads(a.stdout)), 3)
            self.assertFalse(out.exists())
            bare = subprocess.run([sys.executable, '-B', str(SCRIPT), '--dry-run'], capture_output=True, text=True, encoding='utf-8', check=True)
            self.assertEqual(a.stdout, bare.stdout)

    def test_export_requires_output_directory(self):
        result = subprocess.run([sys.executable, '-B', str(SCRIPT)], capture_output=True, text=True, encoding='utf-8')
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('--out is required', result.stderr)

    def test_invalid_png_is_rejected(self):
        with self.assertRaises(ValueError):
            cards.png_size(b'not a PNG')

    def test_static_validator_rejects_spec_and_interaction_mutations(self):
        original = cards.html_cards()
        for before, after in (
            ('.logo{width:74px;height:74px}', '.logo{width:75px;height:74px}'),
            ('top:1259px', 'top:1258px'),
            ('#245348', '#245349'),
            ('<main class="card">', '<main class="card" role="button">'),
            ('<main class="card">', '<main class="card" onclick="x()">'),
            ('字樹花園</span>', '留言分享給朋友</span>'),
        ):
            mutated = dict(original)
            mutated[cards.NAMES[0]] = mutated[cards.NAMES[0]].replace(before, after)
            with self.subTest(before=before, after=after), self.assertRaises(ValueError):
                cards.validate_cards(mutated)

    def test_existing_output_is_not_overwritten(self):
        with tempfile.TemporaryDirectory() as tmp:
            original = Path(tmp) / (cards.NAMES[0] + '.png')
            original.write_bytes(b'keep')
            with self.assertRaises(FileExistsError):
                cards.export(Path(tmp))
            self.assertEqual(original.read_bytes(), b'keep')

    def test_competing_export_locked_during_render_and_retry(self):
        from types import ModuleType
        import struct
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / 'cards'
            out.mkdir()
            page = mock.MagicMock()
            browser = mock.MagicMock()
            browser.version = 'fixture'
            browser.new_page.return_value = page
            png = b'\x89PNG\r\n\x1a\n' + b'\x00' * 4 + b'IHDR' + struct.pack('>II', 1080, 1350)
            page.locator.return_value.screenshot.return_value = png
            page.evaluate.return_value = {}
            cdp = page.context.new_cdp_session.return_value
            cdp.send.side_effect = lambda op, *args: {'root': {'nodeId': 1}} if op == 'DOM.getDocument' else ({'nodeId': 2} if op == 'DOM.querySelector' else {'fonts': []})
            module = ModuleType('playwright.sync_api')
            module.sync_playwright = mock.MagicMock()
            module.sync_playwright.return_value.__enter__.return_value = object()
            failures = []
            def render(*args, **kwargs):
                if not failures:
                    with self.assertRaises(FileExistsError):
                        cards.export(out)
                    failures.append(True)
            page.set_content.side_effect = render
            with mock.patch.dict(sys.modules, {'playwright': ModuleType('playwright'), 'playwright.sync_api': module}), mock.patch.object(cards, 'launch_browser', return_value=(browser, 'fake')):
                manifest = cards.export(out)
                self.assertEqual(len(manifest['cards']), 3)
                with self.assertRaises(FileExistsError):
                    cards.export(out)
                self.assertEqual(len(list(out.iterdir())), 7)
                retry = Path(tmp) / 'retry'
                page.set_content.side_effect = RuntimeError('render failure')
                with self.assertRaises(RuntimeError):
                    cards.export(retry)
                page.set_content.side_effect = None
                self.assertEqual(len(cards.export(retry)['cards']), 3)

    def test_actual_pngs_and_manifest(self):
        try:
            from playwright.sync_api import sync_playwright
        except ImportError:
            self.skipTest('Playwright not installed')
        with sync_playwright() as p:
            try:
                browser, _ = cards.launch_browser(p)
            except RuntimeError:
                self.skipTest('No Chromium browser installed')
            browser.close()
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            with contextlib.redirect_stdout(io.StringIO()):
                manifest = cards.export(out)
            self.assertEqual(len(list(out.glob('*.png'))), 3)
            self.assertEqual(manifest, json.loads((out / 'manifest.json').read_text(encoding='utf-8')))
            for item in manifest['cards']:
                data = (out / item['filename']).read_bytes()
                self.assertEqual(cards.png_size(data), (1080, 1350))
                self.assertEqual(item['sha256'], cards.sha(data))
                self.assertEqual(item['bytes'], len(data))
                self.assertEqual(item['layout_390_equivalent']['width'], 390)
                self.assertEqual(item['layout_390_equivalent']['outside'], [])
                self.assertEqual(item['layout_390_equivalent']['overflow'], [])
            self.assertEqual(manifest['manual_visual_qa'], 'NOT REVIEWED')


if __name__ == '__main__':
    unittest.main()
