"""Offline discovery and print audit: python tests/funnel01_discovery_audit.py HUB CHANNEL."""
import hashlib, json, re, sys, threading
from io import BytesIO
from pypdf import PdfReader
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse
from xml.etree import ElementTree as ET
from playwright.sync_api import sync_playwright
from wavee_seo_discovery import Page

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'edu-hub/site'))
import pages as site_pages

def check_robots(text):
    directives = []
    for line in text.splitlines():
        line = line.split('#', 1)[0].strip()
        if ':' in line:
            key, value = line.split(':', 1)
            directives.append((key.strip().lower(), value.strip()))
    assert ('user-agent', '*') in directives
    assert not any(k == 'disallow' and v == '/' for k, v in directives)
    assert ('sitemap', 'https://wordtreegarden.com/sitemap.xml') in directives


try:
    check_robots('User-agent: *\nDisallow: /\nSitemap: https://wordtreegarden.com/sitemap.xml')
except AssertionError:
    pass
else:
    raise AssertionError('robots global-block counterexample was accepted')
check_robots('User-agent: *\nDisallow: /private\nSitemap: https://wordtreegarden.com/sitemap.xml')

root = Path(sys.argv[1]).resolve()
origin = 'https://wordtreegarden.com'
raw = {name: (root / name).read_text(encoding='utf-8') for name in ('robots.txt', 'sitemap.xml', 'llms.txt', 'resources.json')}
items = json.loads(raw['resources.json'])
urls = {item['url'] for item in items}
sitemap_entries_urls = [x.text for x in ET.fromstring(raw['sitemap.xml']).iter('{http://www.sitemaps.org/schemas/sitemap/0.9}loc')]
link_entries = [angle or plain for angle, plain in re.findall(r'\]\(\s*(?:<([^>]*)>|([^\s)]*))(?:\s+[^)]*)?\)', raw['llms.txt'])]
sitemap, links = set(sitemap_entries_urls), set(link_entries)
fixed_paths = ('/', '/tools/chinese-worksheet/', '/tools/english-dictation/',
               '/tools/english-spelling/', '/tools/english-flashcards/',
               '/tools/english-story-exam/', '/tools/chinese-exam/', '/tools/math-exam/', '/tools/chinese-idioms/', '/resources/',
               '/privacy/', '/credits/', '/reading/', '/reading/library/', '/app/')
expected = {origin + path for path in fixed_paths} | {
    origin + '/reading/' + slug + '/' for slug in site_pages.READING_LESSONS
}

def check_discovery(name, entries):
    actual = set(entries)
    assert len(entries) == len(actual), f'{name}: duplicate URLs'
    assert actual == expected, f'{name}: missing={sorted(expected - actual)} extra={sorted(actual - expected)}'

for name, entries in (('resources', [item['url'] for item in items]),
                      ('sitemap', sitemap_entries_urls), ('llms', link_entries)):
    check_discovery(name, entries)
    try:
        check_discovery(name, [url for url in entries if url != origin + '/tools/english-story-exam/'])
    except AssertionError:
        pass
    else:
        raise AssertionError(f'{name}: missing story exam counterexample was accepted')
assert set(re.findall(r'https?://[^\s)>"]+', raw['llms.txt'])) == urls
check_robots(raw['robots.txt'])
for item in items:
    assert item['url'] == origin + item['path'], item
for url in urls:
    path = urlparse(url).path
    assert url == origin + path and not any(path.rstrip('/') == x or path.startswith(x + '/') for x in ('/account', '/workbench', '/sync', '/teacher', '/english-trial', '/beta'))
    page = Page(); page.feed((root / path.strip('/') / 'index.html').read_text(encoding='utf-8'))
    assert page.canonical == [url] and all(page.meta.get('og:' + x) for x in ('title', 'description', 'url', 'image', 'type'))
    assert page.meta['og:url'] == url and page.data and page.data[0]['url'] == url
# REL-C01: public data source and license credits, linked from every shared footer.
assert origin + '/credits/' in urls
credits = (root / 'credits/index.html').read_text(encoding='utf-8')
for term in ('教育部標準楷書', 'CC BY-ND', 'Arphic Public License', 'AnimCJK', 'Unihan', 'Unicode License',
             '中華語文知識庫', 'g0v/moedict-data-csld', '姓名標示－非商業性－禁止改作 4.0', '並非教育部發布',
             '中央研究院大腦與語言實驗室', '115上114下學期生字表', '教育百科', '字樹花園自編',
             'PP-OCRv5', 'Apache License 2.0', 'ONNX Runtime Web', 'MIT License', 'Hanzi Writer',
             'Google Cloud Text-to-Speech', 'hello@wordtreegarden.com'):
    assert term in credits, term
for claim in ('已取得授權', '經授權', '授權使用本站'):
    assert claim not in credits, claim
for local in re.findall(r'href="(/[^"#]+)"', credits):
    assert (root / local.strip('/')).is_file() or (root / local.strip('/') / 'index.html').is_file(), local
for html_file in [root / urlparse(u).path.strip('/') / 'index.html' for u in urls] + [root / 'zh-worksheet/index.html', root / '404.html']:
    assert '<a href="/credits/">資料來源與授權</a>' in html_file.read_text(encoding='utf-8'), html_file
worksheet = (root / 'zh-worksheet/index.html').read_text(encoding='utf-8')
assert 'moedict-data-csld' in worksheet and '教育部權威資料庫' not in (root / 'zh-worksheet/script.js').read_text(encoding='utf-8')
assert 'hanzi-writer' in (root / 'vendor/LICENSES.txt').read_text(encoding='utf-8')
# GROW-F01: static article content, image weight, structured data, FAQs and sitemap lastmod.
html_by_url = {u: (root / urlparse(u).path.strip('/') / 'index.html').read_text(encoding='utf-8') for u in urls}
for url, html in html_by_url.items():
    assert 'story-bookshelf.png' not in html and '<img hidden class="hero-art"' not in html, url
    for src in re.findall(r'<img\b[^>]*\bsrc="(/assets/[^"]+)"', html):
        assert (root / src[1:]).stat().st_size <= 300 * 1024, (url, src)
    description = re.search(r'<meta name="description" content="([^"]*)"', html).group(1)
    assert description and not description.startswith('字樹花園。'), url
    assert '<meta name="twitter:card" content="summary_large_image">' in html, url
    parsed = Page(); parsed.feed(html)
    types = [entry.get('@type') for entry in parsed.data]
    if url == origin + '/':
        site, org = parsed.data[0], parsed.data[1]
        assert site['@type'] == 'WebSite' and site['name'] == '字樹花園' and site['url'] == origin + '/'
        assert org['@type'] == 'Organization' and org['@id'] == origin + '/#organization' and org['logo'].endswith('/assets/brand-512.png')
        assert '字樹花園' in description
    else:
        assert 'WebSite' not in types and 'Organization' not in types, (url, types)
reading = {'reading': ('bookshelf', None)} | {'reading/' + slug: (slug, lesson) for slug, lesson in site_pages.READING_LESSONS.items()}
for route, (slug, lesson) in reading.items():
    url = origin + '/' + route + '/'; html = html_by_url[url]
    art = site_pages.READING_ART.get(slug)
    if art is not None:
        hero = re.search(r'<img class="hero-art"[^>]*>', html).group(0)
        assert f'src="{art["src"]}"' in hero and f'alt="{art["alt"]}"' in hero and 'width="960" height="640"' in hero, (route, hero)
    else:
        assert '<div class="lesson-cover hero-art"' in html, route
    title = re.search(r'<title>([^<]+)</title>', html).group(1)
    description = re.search(r'<meta name="description" content="([^"]*)"', html).group(1)
    assert '閱讀理解' in title and title.endswith('｜字樹花園'), title
    assert '年級' in description and '4 題' in description and '列印' in description, description
    parsed = Page(); parsed.feed(html); article = parsed.data[0]
    assert article['@type'] == 'Article' and article['headline'] and article['inLanguage'] == 'zh-Hant-TW', route
    assert article['publisher']['@id'] == origin + '/#organization', route
    if art is not None:
        assert article['image'] == origin + art['src'], route
    else:
        assert 'image' not in article, route
    if lesson:
        band, genre = site_pages.reading_labels(lesson)
        assert f'<p class="eyebrow">{band}閱讀 · {genre}</p>' in html, route
        stems = re.findall(r'<li>([^<]+)</li>', re.search(r'<section class="question-preview".*?</section>', html, re.S).group(0))
        assert stems == [item['q'] for item in lesson['questions']], route
        assert 'data-check' not in html and 'class="feedback"' not in html, route
from html.parser import HTMLParser

class GuideFAQ(HTMLParser):
    def __init__(self):
        super().__init__(); self.in_guide = False; self.depth = 0; self.field = None; self.pairs = []; self.question = ''
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'section' and 'tool-seo-guide' in attrs.get('class', '').split():
            self.in_guide = True; self.depth = 1
        elif self.in_guide and tag == 'section':
            self.depth += 1
        if self.in_guide and tag in ('summary', 'p'):
            self.field = tag; self.text = []
    def handle_data(self, data):
        if self.field: self.text.append(data)
    def handle_endtag(self, tag):
        if self.in_guide and tag == self.field:
            value = ''.join(self.text)
            if tag == 'summary': self.question = value
            elif self.question: self.pairs.append((self.question, value)); self.question = ''
            self.field = None
        if self.in_guide and tag == 'section':
            self.depth -= 1
            if not self.depth: self.in_guide = False

def check_faq(html, route):
    visible = GuideFAQ(); visible.feed(html)
    parsed = Page(); parsed.feed(html)
    faq, = [entry for entry in parsed.data if entry.get('@type') == 'FAQPage']
    structured = [(q['name'], q['acceptedAnswer']['text']) for q in faq['mainEntity']]
    assert visible.pairs and structured == visible.pairs, f'{route}: FAQ mismatch'
    questions = [q for q, _ in structured]
    assert len(questions) == len(set(questions)), f'{route}: duplicate FAQ question'
    return tuple(questions)

faq_sets = []
for route, page in site_pages.PAGES.items():
    if page.subject in site_pages.GUIDE_TOPICS or page.subject == 'reading-library':
        faq_sets.append(check_faq(html_by_url[origin + '/' + route + '/'], route))
assert len(set(faq_sets)) == len(faq_sets)

# Compare with the tool's topic definitions and the IDs referenced by its books.
source_dir = Path(__file__).resolve().parents[1] / 'edu-hub/site'
topics_source = (source_dir / 'math-topics.js').read_text(encoding='utf-8')
upper_source = (source_dir / 'math-upper.js').read_text(encoding='utf-8')
books_source = (source_dir / 'math-textbooks.js').read_text(encoding='utf-8') + upper_source.split('export const UPPER_BOOKS = [', 1)[1]
book_ids = set(re.findall(r"'([a-f]-[a-z0-9-]+)'", books_source))
definitions = re.findall(r"^  topic\('([^']+)', (\d), '([^']+)'", topics_source, re.M)
definitions += re.findall(r"^  '([^']+)': \[(\d), '([^']+)'", upper_source, re.M)
def check_math(html):
    found = re.findall(r'<h3>([一二三四五六])年級數學考卷可以出的單元</h3><p>(.*?)</p>', html)
    assert [grade for grade, _ in found] == list('一二三四五六'), 'math: missing or duplicate grade'
    from html import unescape
    for number, (_, text) in enumerate(found, 1):
        expected_names = [name for key, grade, name in definitions if int(grade) == number and key in book_ids]
        assert expected_names and unescape(text) == '、'.join(expected_names) + '。', f'math: grade {number} topics differ'
math_html = html_by_url[origin + '/tools/math-exam/']
check_math(math_html)
idiom_source = (source_dir / 'idiom-bank.js').read_text(encoding='utf-8')
idioms = [json.loads(line.strip().rstrip(',')) for line in idiom_source.splitlines() if line.startswith('  {"idiomId"')]
idiom_bands = [item['gradeBand'] for item in idioms]
assert all(idiom_bands.count(band) == 40 for band in ('low', 'middle', 'high')) and len(idiom_bands) == 120
assert all(len(item['questionTemplates']) == 3 for item in idioms)
assert '低、中、高年級各 40 則，共 120 則' in html_by_url[origin + '/tools/chinese-idioms/']
assert all(len(lesson['questions']) == 4 for lesson in site_pages.READING_LESSONS.values())

# Verify the checks reject structured-only answer drift and a missing grade.
faq_html = html_by_url[origin + '/tools/chinese-worksheet/']
answer = json.dumps(site_pages.tool_faq('zh')[0][1], ensure_ascii=False)
broken_faq = faq_html.replace(answer, json.dumps('broken answer'), 1)
assert broken_faq != faq_html
try:
    check_faq(broken_faq, 'broken FAQ')
except AssertionError:
    print('PASS counterexample: JSON-LD answer drift rejected')
else:
    raise AssertionError('FAQ answer drift was accepted')
broken_math = re.sub(r'<h3>六年級數學考卷可以出的單元</h3><p>.*?</p>', '', math_html, count=1)
assert broken_math != math_html
try:
    check_math(broken_math)
except AssertionError:
    print('PASS counterexample: missing math grade rejected')
else:
    raise AssertionError('missing math grade was accepted')
sitemap_entries = ET.fromstring(raw['sitemap.xml']).findall('{http://www.sitemaps.org/schemas/sitemap/0.9}url')
lastmods = [entry.findtext('{http://www.sitemaps.org/schemas/sitemap/0.9}lastmod') for entry in sitemap_entries]
assert all(value is None or re.fullmatch(r'\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:Z|[+-]\d\d:\d\d)', value) for value in lastmods), lastmods
if any(lastmods):
    assert all(lastmods), 'lastmod must be present for every URL or none'
for name in ('sitemap.xml', 'llms.txt', 'resources.json'):
    for forbidden in ('/account', '/workbench', '/sync', '/teacher', '/english-trial', '/beta', '/q/', 'utm_'):
        assert forbidden not in raw[name], (name, forbidden)
# Exact matrix fingerprints are pinned to independently decoded standard symbols,
# covering format, data, mask and Reed-Solomon error correction bits.
# GROW-E01 D3 deliberately added one short-path QR per printed tool so a scanned
# sheet can be attributed (/q/<code>/ -> tool with utm_source=print). Each is
# still version 2-L (25 modules + 4-module quiet zone), the same printed size as
# the original. The new fingerprints were decoded with OpenCV QRCodeDetector to
# https://wordtreegarden.com/q/<code>/ before pinning; the original site QR is kept.
QR_MATRICES = {
    'qr-wordtreegarden.svg': '31848a9f6fd955cb06a5d6161f3cca4f65056d22dfde3133caf061b48e8ce41f',  # https://wordtreegarden.com/
    'qr-print-e.svg': '85f2687902054b0d3c0c3e9172afc6fbc8c1b7cc7f374189a339f4afe3a211fd',  # /q/e/ chinese exam
    'qr-print-d.svg': '1c3c52a5bdef6d7c8660b880d6bccc1fa251e28dc0f66c3ec4afefb9fc3fe644',  # /q/d/ english dictation
    'qr-print-s.svg': 'f7bff8e70b32c02f9fd7d0229f70a6bfa7905117d3d05c4ad2d6dadf2fa7e4ba',  # /q/s/ english spelling
    'qr-print-c.svg': '4b6fbf97ef79c5d06309a4ad7458fe3afc903a92782d528b660b08dc62ec8b7b',  # /q/c/ english flashcards
    'qr-print-r.svg': '72f5b57297007272380018079873a7f968bd53d15b2f9581284349dc678fe521',  # /q/r/ reading
}
for qr_name, qr_digest in QR_MATRICES.items():
    svg = (root / 'assets' / qr_name).read_text(encoding='utf-8')
    node = ET.fromstring(svg); ns = '{http://www.w3.org/2000/svg}'
    assert node.tag == ns + 'svg' and not re.search(r'(?:href|url\s*\(|<script|<image|<!DOCTYPE)', svg, re.I), qr_name
    assert node.attrib['viewBox'] == '0 0 33 33', qr_name
    background, group = list(node)
    assert background.attrib == {'width':'33', 'height':'33', 'fill':'#ffffff'} and group.attrib == {'fill':'#000000'}, qr_name
    black = set()
    for rect in group:
        assert rect.tag == ns + 'rect' and rect.attrib['width'] == rect.attrib['height'] == '1'
        x, y = int(rect.attrib['x']), int(rect.attrib['y']); assert 4 <= x < 29 and 4 <= y < 29 and (x,y) not in black
        black.add((x,y))
    for ox, oy in ((4,4),(22,4),(4,22)):
        for y in range(7):
            for x in range(7):
                assert ((ox+x,oy+y) in black) == (x in (0,6) or y in (0,6) or (2 <= x <= 4 and 2 <= y <= 4)), qr_name
    matrix = ''.join('1' if (x,y) in black else '0' for y in range(33) for x in range(33))
    assert hashlib.sha256(matrix.encode()).hexdigest() == qr_digest, qr_name
# Every printed QR points at a noindex short path that is never part of discovery.
for code in 'edscr':
    redirect = (root / 'q' / code / 'index.html').read_text(encoding='utf-8')
    assert 'noindex' in redirect and 'utm_source=print' in redirect and '<script' not in redirect, code
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(root)))
threading.Thread(target=server.serve_forever, daemon=True).start(); base = f'http://127.0.0.1:{server.server_port}'
try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(**({'channel': sys.argv[2]} if sys.argv[2] != 'chromium' else {})); page = browser.new_page(service_workers='block', viewport={'width':375,'height':900})
        external = []
        def local_only(route):
            url = route.request.url
            if url.startswith((base + '/', 'data:', 'blob:')):
                route.continue_()
            else:
                external.append(url); route.abort()
        page.route('**/*', local_only)
        for route in ('chinese-exam','english-dictation','english-spelling','english-flashcards','reading'):
            url = base + ('/reading/middle-science/?print=student' if route == 'reading' else '/tools/' + route + '/')
            page.goto(url, wait_until='load')
            if route == 'chinese-exam':
                page.locator('#words').fill('山 ㄕㄢ'); page.locator('#generate').click()
            elif route.startswith('english-'):
                page.locator('#english-example').click(); page.locator('#dictation-generate').click()
            footer = page.locator('.print-brand-footer').first
            assert footer.count() and not footer.is_visible(), route
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), route
            page.emulate_media(media='print')
            if route == 'chinese-exam':
                assert not page.locator('#pages').is_visible()
                page.evaluate("dispatchEvent(new Event('beforeprint'))")
            assert footer.is_visible(), route
            image = footer.locator('img'); assert image.is_visible() and image.evaluate('(e) => e.complete && e.naturalWidth > 0')
            assert image.get_attribute('src') == '/assets/qr-print-' + {'chinese-exam':'e','english-dictation':'d','english-spelling':'s','english-flashcards':'c','reading':'r'}[route] + '.svg', route
            page.emulate_media(media='screen')
        # Inspect each actual A4 print layout and its PDF, including all questions.
        page.set_viewport_size({'width': 794, 'height': 1123})
        for route, contents in (
            ('chinese-exam', '.question, .sheet-footer'),
            ('english-dictation', '.dictation-rows li, .dictation-page-foot'),
            ('reading', '.sheet-story p, .sheet-question, .provenance'),
        ):
            page.emulate_media(media='screen')
            page.goto(base + ('/reading/low-story/?print=student' if route == 'reading' else '/tools/' + route + '/'), wait_until='load')
            if route == 'chinese-exam':
                page.locator('#words').fill('\u5c71 \u3115\u3122\n\u6c34 \u3115\u3128\u02c7\n\u5929 \u310a\u3127\u3122\n\u5730 \u3109\u3127\u02cb\n\u65e5 \u3116\u02cb\n\u6708 \u3129\u311d\u02cb\n\u4eba \u3116\u3123\u02ca\n\u53e3 \u310e\u3121\u02c7')
                page.locator('#generate').click()
                assert page.locator('.question').count() == 8, page.locator('#status').inner_text()
            elif route == 'english-dictation':
                page.locator('#english-example').click()
                page.locator('#dictation-generate').click()
                assert page.locator('.dictation-rows li').count() == 8
            page.emulate_media(media='print')
            if route == 'chinese-exam':
                assert not page.locator('#pages').is_visible()
                page.evaluate("dispatchEvent(new Event('beforeprint'))")
            footer = page.locator('.print-brand-footer').first
            box = footer.bounding_box()
            assert box and box['x'] >= 0 and box['y'] >= 0 and box['x'] + box['width'] <= 794 + 1 and box['y'] + box['height'] <= 1123 + 1, (route, box)
            for element in page.locator(contents).all():
                other = element.bounding_box()
                if other:
                    assert not (box['x'] < other['x'] + other['width'] and other['x'] < box['x'] + box['width'] and box['y'] < other['y'] + other['height'] and other['y'] < box['y'] + box['height']), (route, box, other)
            pdf = PdfReader(BytesIO(page.pdf(format='A4', print_background=True)))
            assert len(pdf.pages) == 1, (route, len(pdf.pages), [p.extract_text()[-180:] for p in pdf.pages])
            assert pdf.pages[0].extract_text().strip(), route
            print('PASS A4 footer and PDF:', route, len(pdf.pages), 'page')
        assert not external, external
        browser.close()
finally:
    server.shutdown(); server.server_close()
print('PASS: discovery consistency, QR matrix, offline requests, print and mobile')

