"""Verify the built website privacy page and shared footer."""
import argparse
from functools import partial
from html.parser import HTMLParser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re
import subprocess
from threading import Thread
from urllib.request import urlopen
from xml.etree import ElementTree


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.footer = False
        self.href = None
        self.links = []
        self.main = False
        self.main_links = []
        self.ids = set()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if attrs.get('id'):
            self.ids.add(attrs['id'])
        if tag == 'main':
            self.main = True
        if tag == 'a' and self.main:
            self.main_links.append(attrs.get('href'))
        if tag == 'footer':
            self.footer = True
        if tag == 'a' and self.footer:
            self.href = attrs.get('href')

    def handle_data(self, data):
        if self.href:
            self.links.append((data.strip(), self.href))

    def handle_endtag(self, tag):
        if tag == 'a':
            self.href = None
        if tag == 'footer':
            self.footer = False
        if tag == 'main':
            self.main = False


repo = Path(__file__).resolve().parents[1]
default_base = 'origin/main' if subprocess.run(
    ['git', 'rev-parse', '--verify', 'origin/main'], cwd=repo,
    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
).returncode == 0 else 'HEAD^1'
argument_parser = argparse.ArgumentParser()
argument_parser.add_argument('directory')
argument_parser.add_argument('--base-ref', default=default_base)
args = argument_parser.parse_args()
root = Path(args.directory).resolve()
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'
try:
    with urlopen(base + '/privacy/') as response:
        assert response.status == 200
        html = response.read().decode('utf-8')
    for term in ('訪客', 'localStorage', 'sessionStorage', 'Google', 'Supabase', '家庭同步',
                 '照片', 'WASM', '瀏覽器內', 'Service Worker', '公開靜態資源',
                 'hello@wordtreegarden.com', 'iOS App 隱私權政策', '2026-12-15'):
        assert term in html, term
    assert 'https://gavin0099.github.io/english-vocab-trainer/privacy.html' in html
    assert not re.search(r'[\w.+-]+@gmail\.com', html, re.I)
    for route in ('/', '/resources/', '/tools/chinese-worksheet/', '/account/', '/reading/library/'):
        with urlopen(base + route) as response:
            parser = Links()
            parser.feed(response.read().decode('utf-8'))
        assert ('隱私權政策', '/privacy/') in parser.links, route
        assert ('使用支援', '/account/#support') in parser.links, route
        if route == '/account/':
            assert '/privacy/' in parser.main_links
            assert 'support' in parser.ids
    sitemap = ElementTree.fromstring((root / 'sitemap.xml').read_bytes())
    assert any(item.text == 'https://wordtreegarden.com/privacy/' for item in sitemap.iter('{http://www.sitemaps.org/schemas/sitemap/0.9}loc'))
    protected = ['edu-hub/chinese-account/family-bootstrap.js', 'edu-hub/chinese-account/family-sync.mjs',
                 'edu-hub/chinese-account/vendor/backupData.mjs', 'edu-hub/chinese-account/vendor/indexedDbQueueStorage.mjs',
                 'tests/r11ux_family_production.py',
                 'edu-hub/site/reading-progress.js', 'deployment/']
    changed = subprocess.check_output(['git', 'status', '--porcelain', '--', *protected], cwd=repo, text=True)
    assert not changed, changed
    changed = subprocess.check_output(['git', 'diff', '--name-only', args.base_ref, '--', *protected], cwd=repo, text=True)
    assert not changed, changed
    print('PASS website privacy page, footer, sitemap and protected files')
finally:
    server.shutdown()
    server.server_close()
