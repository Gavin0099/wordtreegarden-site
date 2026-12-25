"""Math exam page: A4 pages, answer separation, reprint, settings, phones, in-app browsers, not listed.

Usage: python tests/math_exam_e2e.py <hub directory> chrome|msedge|chromium [--out directory]
"""
import argparse, functools, http.server, json, re, tempfile, threading, unicodedata
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from pypdf import PdfReader

parser = argparse.ArgumentParser()
parser.add_argument('hub'); parser.add_argument('channel'); parser.add_argument('--out')
args = parser.parse_args()
HUB = Path(args.hub).resolve()
OUT = Path(args.out or tempfile.mkdtemp()).resolve(); OUT.mkdir(parents=True, exist_ok=True)


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_): pass


server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(HUB)))
threading.Thread(target=server.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{server.server_port}/tools/math-exam/'

# Overlap and overflow, measured on the drawn page. Text boxes use their own ranges.
LAYOUT = """() => {
  const bad = [];
  document.querySelectorAll('.math-page').forEach((page, n) => {
    const box = page.getBoundingClientRect(), body = page.querySelector('.math-body').getBoundingClientRect();
    if (Math.abs(box.height / box.width - 297 / 210) > .005) bad.push([n, 'shape']);
    const parts = [...page.querySelectorAll('.math-item, .math-head, .math-context, .math-about, h3')].map(e => [e, e.getBoundingClientRect()]);
    for (const [e, r] of parts) if (r.bottom > body.bottom + 1 || r.right > body.right + 1 || r.left < body.left - 1) bad.push([n, 'outside', e.className, e.textContent.slice(0, 30)]);
    parts.forEach(([a, x], i) => parts.slice(i + 1).forEach(([b, y]) => {
      if (!a.contains(b) && Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1) bad.push([n, 'overlap', a.textContent.slice(0, 20), b.textContent.slice(0, 20)]);
    }));
    for (const item of page.querySelectorAll('.math-item-body')) {
      const r = item.getBoundingClientRect();
      for (const child of item.querySelectorAll('svg, span, p')) { const c = child.getBoundingClientRect(); if (c.right > r.right + 1.5) bad.push([n, 'wide', item.textContent.slice(0, 30)]); }
    }
  });
  return bad;
}"""
ANSWER_WORDS = ['答案：', '答案與評分', '給分', '想法：', '也算對', '常見錯誤', '考卷種子', '學習內容']


def choose(page, grade, mode, units=None):
    page.locator(f'input[name=math-grade][value="{grade}"]').check()
    page.locator(f'input[name=math-mode][value={mode}]').check()
    if units is None:
        page.locator('#math-all').click()
    else:
        for box in page.locator('#math-units input').all():
            box.set_checked(box.get_attribute('value') in units)


def make(page):
    page.locator('#math-generate').click()
    expect(page.locator('#math-status')).to_contain_text('共')
    expect(page.locator('.math-foot').last).to_contain_text('頁')


def show(page, part):
    page.locator(f'#math-{part}').click()
    expect(page.locator('#math-status')).to_contain_text('答案卷共' if part == 'answers' else '學生卷共')


with sync_playwright() as p:
    browser = p.chromium.launch(**({} if args.channel == 'chromium' else {'channel': args.channel}))
    context = browser.new_context(viewport={'width': 1360, 'height': 900})
    context.add_init_script('window.printed = 0; window.print = () => { window.printed++; };')
    page = context.new_page()
    errors, outside = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' and 'Content Security' in m.text else None)
    page.on('request', lambda r: None if r.url.startswith(URL.split('/tools')[0]) or r.url.startswith(('data:', 'blob:')) else outside.append(r.url))
    page.goto(URL, wait_until='networkidle')
    assert 'noindex' in page.locator('meta[name=robots]').get_attribute('content')

    # Nothing chosen, then a range that is too small, then the suggested units.
    page.locator('#math-generate').click()
    expect(page.locator('#math-status')).to_contain_text('請先勾選')
    choose(page, 1, 'unit', ['g1-money']); page.locator('#math-generate').click()
    expect(page.locator('#math-status')).to_contain_text('題目還不夠')
    expect(page.locator('#math-status')).to_contain_text('100 以內的數')
    expect(page.locator('#math-result')).to_be_hidden()

    report = []
    for grade in (1, 2):
        for mode in ('unit', 'mixed'):
            choose(page, grade, mode)
            for sample in range(4):
                make(page)
                for part in ('student', 'answers'):
                    show(page, part)
                    bad = page.evaluate(LAYOUT); assert not bad, (grade, mode, part, bad[:5])
                    assert not (page.locator('.math-paper').inner_html().count('undefined'))
                    count = page.locator('.math-page').count(); assert count <= (3 if part == 'student' else 5), (grade, mode, part, count)
                    if part == 'student':
                        html = page.locator('.math-paper').inner_html()
                        assert not [w for w in ANSWER_WORDS if w in html], 'answer text on the student paper'
                        labels = page.locator('.math-paper [aria-label]').evaluate_all('list => list.map(e => e.getAttribute("aria-label"))')
                        assert not [x for x in labels if re.search(r'\d', x)], labels
                        smallest = page.locator('.math-prompt').first.evaluate('e => parseFloat(getComputedStyle(e).fontSize)'); assert smallest >= 18.6, smallest
                    if sample: continue
                    path = OUT / f'math-g{grade}-{mode}-{part}.pdf'
                    page.pdf(path=path, prefer_css_page_size=True, print_background=False)
                    pdf = PdfReader(path)
                    # Chrome writes some characters as look-alike radicals; NFKC restores them.
                    text = re.sub(r'\s+', '', unicodedata.normalize('NFKC', ''.join(x.extract_text() for x in pdf.pages)))
                    words = [unicodedata.normalize('NFKC', w) for w in ANSWER_WORDS]
                    assert len(pdf.pages) == count, (path.name, len(pdf.pages), count)
                    assert all(abs(float(x.mediabox.width) - 595) < 2 and abs(float(x.mediabox.height) - 842) < 2 for x in pdf.pages)
                    assert (not any(w in text for w in words)) if part == 'student' else all(w in text for w in words)
                    report.append((path.name, count))
    print('PAPERS PASS', report, flush=True)

    # Printing keeps the paper, a new paper changes it, a changed setting blocks printing.
    show(page, 'student'); before = page.locator('.math-paper').inner_text()
    page.locator('#math-print-answers').click(); page.wait_for_function('window.printed === 1')
    assert '常見錯誤' in page.locator('.math-paper').inner_text()
    page.locator('#math-print-student').click(); page.wait_for_function('window.printed === 2')
    assert page.locator('.math-paper').inner_text() == before
    page.locator('#math-again').click(); page.wait_for_function('text => document.querySelector(".math-foot")?.innerText && document.querySelector(".math-paper").innerText !== text', arg=before)
    page.locator('#math-units input').first.uncheck()
    expect(page.locator('.math-page')).to_have_count(0); expect(page.locator('#math-print-student')).to_be_disabled()
    page.locator('input[name=math-grade][value="1"]').check(); expect(page.locator('#math-units input:checked')).to_have_count(0)
    assert page.evaluate('Object.keys(localStorage).filter(k => /math/i.test(k)).length + (document.cookie.includes("math") ? 1 : 0)') == 0
    assert not errors, errors
    assert not outside, outside
    print('CONTROLS PASS', flush=True)

    for width in (360, 390):
        page.set_viewport_size({'width': width, 'height': 800}); choose(page, 2, 'mixed'); make(page)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), width
        assert page.locator('.math-page').first.evaluate('e => e.getBoundingClientRect().width <= innerWidth'), width
        assert not page.evaluate(LAYOUT)
        phone = OUT / f'phone-{width}.pdf'; page.pdf(path=phone, prefer_css_page_size=True)
        assert len(PdfReader(phone).pages) == page.locator('.math-page').count()
    context.close()

    for name, agent in {'LINE': ' Line/14.0.0', 'Facebook': ' [FBAN/FB4A;FBAV/480.0.0.0;]'}.items():
        phone = browser.new_context(viewport={'width': 390, 'height': 800}, is_mobile=True, has_touch=True,
                                    user_agent='Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0 Mobile Safari/537.36' + agent)
        phone.add_init_script('window.printed = 0; window.print = () => { window.printed++; };')
        tab = phone.new_page(); tab.goto(URL, wait_until='networkidle'); choose(tab, 1, 'unit'); make(tab)
        tab.locator('#math-print-student').click(); tab.wait_for_timeout(300)
        assert tab.evaluate('window.printed') == 0, name
        assert re.search('瀏覽器', tab.locator('body').inner_text()), name
        phone.close()
    browser.close()

for name in ('sitemap.xml', 'llms.txt', 'resources.json', 'index.html', 'resources/index.html'):
    path = HUB / name
    if path.exists(): assert 'math-exam' not in path.read_text(encoding='utf-8'), name
print('PHONES, IN-APP BROWSERS AND LISTING PASS')
