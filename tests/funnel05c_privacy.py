"""Verify the built website privacy page and shared footer."""
import argparse
from functools import partial
from html.parser import HTMLParser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re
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


argument_parser = argparse.ArgumentParser()
argument_parser.add_argument('directory')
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
                 '字樹花園站方', '驗證請求者身分', '主要資料庫', '備份輪替', '每台裝置',
                 '資料使用限制', 'hello@wordtreegarden.com', 'iOS App 隱私權政策'):
        assert term in html, term
    assert 'https://gavin0099.github.io/english-vocab-trainer/privacy.html' in html
    assert not re.search(r'[\w.+-]+@gmail\.com', html, re.I)
    with urlopen(base + '/app/') as response:
        app = response.read().decode('utf-8')
    for name in ('privacy', 'support'):
        assert f'href="https://gavin0099.github.io/english-vocab-trainer/{name}.html"' in app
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
    print('PASS website privacy page, footer, app links and sitemap')
finally:
    server.shutdown()
    server.server_close()
