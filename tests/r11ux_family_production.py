from pathlib import Path
from html.parser import HTMLParser
import base64
import hashlib
import re
import sys

class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.csp = []
        self.robots = []
        self.canonical = []
        self.inline = []
        self.current = None
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'meta' and a.get('http-equiv', '').lower() == 'content-security-policy': self.csp.append(a.get('content', ''))
        if tag == 'meta' and a.get('name', '').lower() == 'robots': self.robots.append(a.get('content', ''))
        if tag == 'link' and a.get('rel', '').lower() == 'canonical': self.canonical.append(a.get('href', ''))
        if tag == 'script' and 'src' not in a: self.current = []
    def handle_data(self, data):
        if self.current is not None: self.current.append(data)
    def handle_endtag(self, tag):
        if tag == 'script' and self.current is not None:
            self.inline.append(''.join(self.current)); self.current = None

def page(path):
    p = Page(); p.feed(path.read_text(encoding='utf8')); return p

hub, family = map(Path, sys.argv[1:])
teacher_routes = ('teacher/vocabulary.html', 'teacher/exam.html', 'teacher/review.html')
private_routes = ('account/index.html', 'workbench/index.html', *teacher_routes)
config = (family / 'account/cloudConfig.js').read_text(encoding='utf8')
assert re.search(r'url: "https://ejsjuyrpoqybpombxwsx\.supabase\.co"', config), 'wrong project configuration'
assert re.search(r'key: "sb_publishable_[A-Za-z0-9._-]+"', config), 'invalid publishable configuration'
assert (family / 'robots.txt').read_bytes() == (hub / 'robots.txt').read_bytes()
assert (family / 'sitemap.xml').read_bytes() == (hub / 'sitemap.xml').read_bytes()
for file in hub.rglob('*.html'):
    rel = file.relative_to(hub)
    counterpart = family / rel
    assert counterpart.exists(), rel
    original, built = page(file), page(counterpart)
    if rel.as_posix() not in private_routes:
        assert original.robots == built.robots, rel
        assert original.canonical == built.canonical, rel
for file in family.rglob('*.html'):
    p = page(file)
    for policy in p.csp:
        script = next((x.strip() for x in policy.split(';') if x.strip().startswith('script-src ')), '')
        for inline in p.inline:
            if not inline: continue
            digest = base64.b64encode(hashlib.sha256(inline.replace('\r\n','\n').encode()).digest()).decode()
            assert "'unsafe-inline'" in script or "'sha256-" + digest + "'" in script, file
for rel in (*private_routes, 'account/sync.html'):
    assert any('noindex' in value for value in page(family / rel).robots), rel
assert not page(family / 'account/sync.html').canonical
print('PASS family production metadata and inline CSP')
