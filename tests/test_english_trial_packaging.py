"""Verify the optional English trial never creates broken site links."""
import importlib.util
from pathlib import Path
import sys
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
spec = importlib.util.spec_from_file_location('build_site', ROOT / 'tools/build_site.py')
build_site = importlib.util.module_from_spec(spec)
spec.loader.exec_module(build_site)


class EnglishTrialPackagingTests(unittest.TestCase):
    def trial(self, directory):
        (directory / 'assets').mkdir()
        (directory / 'try-one.html').write_text(
            '<meta name="wordtreegarden-english-app" '
            'content="https://localhost:43132/english-vocab-trainer/">'
            '<script type="module" src="./assets/trial.js"></script>'
            '<link rel="stylesheet" href="./assets/trial.css">',
            encoding='utf-8',
        )
        (directory / 'assets/trial.js').write_text('/* trial */', encoding='utf-8')
        (directory / 'assets/trial.css').write_text('/* style */', encoding='utf-8')
        (directory / 'assets/cat.m4a').write_bytes(b'audio')

    def files(self):
        return {
            'site.js': b'<!-- english-trial-home --><!-- english-trial-tool -->',
            'resources/index.html': b'<!-- english-trial-resources -->',
            'app/index.html': (b'<!-- english-trial-app -->'
                               b'<a href="https://gavin0099.github.io/english-vocab-trainer/">App introduction</a>'),
            'index.html': b'<nav id="tools"></nav>',
        }

    def test_explicit_trial_includes_identical_assets_and_return_url(self):
        with tempfile.TemporaryDirectory() as tmp:
            directory = Path(tmp)
            self.trial(directory)
            files = self.files()
            build_site.add_english_trial(files, directory, 'https://localhost:43132/english-vocab-trainer/')
            for name in ('site.js', 'resources/index.html', 'app/index.html', 'index.html'):
                self.assertIn(b'/english-trial/try-one.html', files[name])
            self.assertIn(b'https://localhost:43132/english-vocab-trainer/', files['resources/index.html'])
            self.assertIn(b'https://localhost:43132/english-vocab-trainer/', files['app/index.html'])
            self.assertIn(b'<a href="https://gavin0099.github.io/english-vocab-trainer/">App introduction</a>', files['app/index.html'])
            self.assertEqual(files['english-trial/assets/cat.m4a'], b'audio')

    def test_direct_trial_preserves_public_pages_and_pinned_assets(self):
        with tempfile.TemporaryDirectory() as tmp:
            directory = Path(tmp)
            self.trial(directory)
            public_pages = self.files()
            files = public_pages.copy()
            build_site.add_english_trial(
                files, directory, 'https://localhost:43132/english-vocab-trainer/',
                link_from_site=False,
            )
            for name, content in public_pages.items():
                self.assertEqual(files[name], content)
            for path in directory.rglob('*'):
                if path.is_file():
                    self.assertEqual(files['english-trial/' + path.relative_to(directory).as_posix()],
                                     path.read_bytes())

    def test_pause_build_keeps_trial_url_without_source_or_active_assets(self):
        import verify_english_trial

        with tempfile.TemporaryDirectory() as tmp:
            directory = Path(tmp) / 'site'
            build_site.build(directory, 'hub', english_trial_presentation='paused')
            verify_english_trial.verify_beta_site(directory, paused=True)
            trial = directory / verify_english_trial.TRIAL_PATH
            self.assertIn('英文試題暫停開放', trial.read_text(encoding='utf-8'))

            script = directory / 'site.js'
            original = script.read_bytes()
            script.write_bytes(original + b'<a href="/english-trial/try-one.html">Trial</a>')
            with self.assertRaisesRegex(ValueError, 'discoverable from site.js'):
                verify_english_trial.verify_beta_site(directory, paused=True)

            script.write_bytes(original)
            (trial.parent / 'unexpected.js').touch()
            with self.assertRaisesRegex(ValueError, 'only the notice'):
                verify_english_trial.verify_beta_site(directory, paused=True)

    def test_rejects_missing_assets_and_unrelated_files(self):
        with tempfile.TemporaryDirectory() as tmp:
            directory = Path(tmp)
            self.trial(directory)
            (directory / 'assets/trial.js').unlink()
            with self.assertRaisesRegex(ValueError, 'missing or non-local assets'):
                build_site.add_english_trial(self.files(), directory, 'https://localhost:43132/english-vocab-trainer/')
            (directory / 'assets/trial.js').write_text('', encoding='utf-8')
            (directory / 'sw.js').write_text('', encoding='utf-8')
            with self.assertRaisesRegex(ValueError, 'Unexpected English trial output'):
                build_site.add_english_trial(self.files(), directory, 'https://localhost:43132/english-vocab-trainer/')

    def test_rejects_missing_duplicate_or_different_app_destination(self):
        with tempfile.TemporaryDirectory() as tmp:
            directory = Path(tmp)
            self.trial(directory)
            html = directory / 'try-one.html'
            original = html.read_text(encoding='utf-8')
            meta = ('<meta name="wordtreegarden-english-app" '
                    'content="https://localhost:43132/english-vocab-trainer/">')
            self.assertIn(meta, original)
            for value in (original.replace(meta, ''), original.replace(meta, meta + meta)):
                html.write_text(value, encoding='utf-8')
                with self.assertRaisesRegex(ValueError, 'destinations must match'):
                    build_site.add_english_trial(self.files(), directory, 'https://localhost:43132/english-vocab-trainer/')
            html.write_text(original, encoding='utf-8')
            with self.assertRaisesRegex(ValueError, 'destinations must match'):
                build_site.add_english_trial(self.files(), directory, 'https://another.example/')

    def test_rejects_insecure_destination(self):
        with tempfile.TemporaryDirectory() as tmp:
            directory = Path(tmp)
            self.trial(directory)
            for url in ('http://example.com/', 'https://name:secret@example.com/',
                        'https://example.com/?user=1', 'https://example.com/#fragment'):
                with self.subTest(url=url), self.assertRaisesRegex(ValueError, 'HTTPS without credentials'):
                    build_site.add_english_trial(self.files(), directory, url)


class PinnedOutputTests(unittest.TestCase):
    def test_exact_paths_and_bytes_required(self):
        import hashlib
        import verify_english_trial
        with tempfile.TemporaryDirectory() as tmp:
            directory = Path(tmp)
            file = directory / 'try-one.html'
            file.write_bytes(b'reviewed')
            pin = {'files': {'try-one.html': hashlib.sha256(b'reviewed').hexdigest()}}
            verify_english_trial.verify_output(directory, pin)
            file.write_bytes(b'modified')
            with self.assertRaisesRegex(ValueError, 'paths or SHA-256'):
                verify_english_trial.verify_output(directory, pin)
            file.unlink()
            with self.assertRaisesRegex(ValueError, 'paths or SHA-256'):
                verify_english_trial.verify_output(directory, pin)
            file.write_bytes(b'reviewed')
            (directory / 'extra').write_bytes(b'extra')
            with self.assertRaisesRegex(ValueError, 'paths or SHA-256'):
                verify_english_trial.verify_output(directory, pin)

    def test_missing_directory_rejected(self):
        import verify_english_trial
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaisesRegex(ValueError, 'missing or symlinked'):
                verify_english_trial.verify_output(Path(tmp) / 'missing', {'files': {}})


if __name__ == '__main__':
    unittest.main()
