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
# Verify the reviewed account bundle and its pinned production dependencies.
for rel, digest in {
    'account/family-sync.js': '61d8941c00aef90f46c1bf530aba9d61cabce5920fac37ef57a9069aac963bba',
    'account/family-bootstrap.js': '6536a401d6d5d84a64e27e6de23ebdd9c80cf635f004d46ea2bce55a075773fd',
    'account/legacy-backup-format.js': '76469866e2f61957e5e9ff77cfab44f1d613b3b6a3557ddda8b3b5f798e3339e',
    'account/indexedDbQueueStorage.js': 'f09bbb3b396acd47dfb6f46683cce65de85e223483dbbad4abad02ea81ca6515',
    'account/googleAuth.js': '2f1e266c7cd04bd51a2b99951d45a5d268f7b0b4e12d168f88244710752ab951',
}.items():
    assert hashlib.sha256((family / rel).read_bytes()).hexdigest() == digest, rel
for rel in teacher_routes:
    html = (family / rel).read_text(encoding='utf8')
    assert '/account/family-bootstrap.js' not in html, rel
    assert 'guestGuard.js' in html, rel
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
for forbidden_source in ('moe-108-basic-1200-pool.json', 'EN-TW01-english-curriculum-rights.md', 'en-tw02-basic-300-spec.json'):
    assert not list(family.rglob(forbidden_source)), f'Forbidden source artifact leaked into family: {forbidden_source}'
print('PASS production client bytes, isolated teacher routes, metadata, source isolation and inline CSP')
