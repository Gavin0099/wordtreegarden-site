"""Check public and family builds for parser-blocking head scripts."""
import subprocess
import sys
import tempfile
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ROUTES = ('index.html', 'reading/library/index.html', 'tools/chinese-exam/index.html')


class HeadScripts(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_head = False
        self.scripts = []

    def handle_starttag(self, tag, attrs):
        if tag == 'head':
            self.in_head = True
        if self.in_head and tag == 'script':
            self.scripts.append(dict(attrs))

    def handle_endtag(self, tag):
        if tag == 'head':
            self.in_head = False


def check(root, family):
    for route in ROUTES:
        parser = HeadScripts()
        parser.feed((root / route).read_text(encoding='utf-8'))
        external = [s for s in parser.scripts if s.get('src')]
        blocking = [s['src'] for s in external if 'defer' not in s and 'async' not in s and s.get('type', '').lower() != 'module']
        assert not blocking, (route, blocking)
        if family:
            assert external[0].get('src') == '/account/family-bootstrap.js', route
            assert 'defer' in external[0], route


with tempfile.TemporaryDirectory() as temp:
    hub = Path(temp) / 'hub'
    subprocess.run([sys.executable, str(ROOT / 'tools/build_site.py'), '--out', str(hub), '--mode', 'hub'], check=True, cwd=ROOT)
    check(hub, False)
    subprocess.run(['node', str(ROOT / 'tools/build_chinese_account_preview.mjs'), str(hub), '--family-sync'], check=True, cwd=ROOT)
    check(hub, True)
print('PERF-03 head scripts: OK')
