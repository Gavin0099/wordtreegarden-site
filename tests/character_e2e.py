"""Character candidate: student and answer A4 papers, answer separation, zhuyin for the low band, phones, not listed anywhere.

Usage: python tests/character_e2e.py <candidate directory from tools/build_idiom_candidate.py> chrome|chromium|webkit [--out directory]
"""
import argparse, functools, http.server, tempfile, threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from pypdf import PdfReader

parser = argparse.ArgumentParser()
parser.add_argument('hub'); parser.add_argument('channel'); parser.add_argument('--out')
args = parser.parse_args()
WEBKIT = args.channel == 'webkit'  # Playwright cannot write PDF files in WebKit; the page layout is still checked.
HUB = Path(args.hub).resolve()
OUT = Path(args.out or tempfile.mkdtemp()).resolve(); OUT.mkdir(parents=True, exist_ok=True)


class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def log_message(self, *_): pass


server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(HUB)))
threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{server.server_port}'
LAYOUT = """() => [...document.querySelectorAll('.idiom-body')].every(node => { const body = node.getBoundingClientRect(), list = [...node.querySelectorAll('.idiom-item, .idiom-head, .idiom-about')].map(e => e.getBoundingClientRect());
  return list.length && list.every((r, i) => r.bottom <= body.bottom + 1 && r.right <= body.right + 1 && (!i || r.top >= list[i - 1].bottom - 1)); })"""

with sync_playwright() as p:
    browser = p.webkit.launch() if WEBKIT else p.chromium.launch(channel=None if args.channel == 'chromium' else args.channel)
    page = browser.new_context(viewport={'width': 1280, 'height': 900}, service_workers='block').new_page(); problems = []
    page.on('pageerror', lambda e: problems.append(str(e))); page.on('console', lambda m: problems.append(m.text) if m.type == 'error' else None)
    page.on('request', lambda r: None if r.url.startswith((BASE, 'data:', 'blob:')) else problems.append(r.url))
    page.goto(BASE + '/tools/chinese-characters/'); page.locator('.idiom-page').wait_for()
    assert page.locator('meta[name=robots]').get_attribute('content').startswith('noindex')
    for band in ('low', 'middle', 'high'):
        page.locator(f'input[name=character-band][value={band}]').check()
        for part in ('student', 'answers'):
            page.locator(f'input[name=character-part][value={part}]').check()
            text = page.locator('.idiom-paper').inner_text()
            pages = page.locator('.idiom-page').count()
            assert pages <= 2 and page.locator('.idiom-item').count() == 10 and page.evaluate(LAYOUT), (band, part, pages)
            assert text.count('答案：') == text.count('解析：') == (10 if part == 'answers' else 0), (band, part)
            assert (page.locator('.idiom-zhuyin').count() > 0) == (band == 'low' and part == 'student'), (band, part)
            if part == 'student':  # The words on the paper, without zhuyin, are exactly the words of the bank.
                assert page.evaluate("""async band => { const {CHARACTER_BANK: bank} = await import('/character-bank.js'), copy = document.querySelector('.idiom-paper').cloneNode(true);
                  copy.querySelectorAll('.idiom-zhuyin').forEach(e => e.remove());
                  return bank.filter(e => e.gradeBand === band).every(e => { const item = [...copy.querySelectorAll('.idiom-item')].find(x => x.querySelector('.idiom-lead').textContent === '（　　）' + e.prompt); return item
                    && e.options.every(o => [...item.querySelectorAll('.idiom-options > span')].some(s => s.textContent.slice(2) === o)); }); }""", band), band
            if WEBKIT: continue
            path = OUT / f'character-{band}-{part}.pdf'; page.pdf(path=str(path), prefer_css_page_size=True)
            pdf = PdfReader(path); box = pdf.pages[0].mediabox
            assert len(pdf.pages) == pages and abs(float(box.width) - 595) < 2 and abs(float(box.height) - 842) < 2, path.name
    page.locator('input[name=character-part][value=student]').check()
    for width in (360, 390):
        page.set_viewport_size({'width': width, 'height': 800})
        for band in ('high', 'low'):
            page.locator(f'input[name=character-band][value={band}]').check()
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth') and page.evaluate(LAYOUT), (width, band)
    for name in ('index.html', 'sitemap.xml', 'llms.txt', 'resources.json', 'resources/index.html', 'sw.js'):
        if (HUB / name).exists(): assert 'chinese-characters' not in (HUB / name).read_text(encoding='utf-8'), name
    assert problems == [], problems[:5]
    browser.close()
print(f'PASS character page: 6 papers{"" if WEBKIT else " as PDF"}, 360/390, not listed ({args.channel}) -> {OUT}')
