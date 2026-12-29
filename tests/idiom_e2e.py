"""Idiom page: A4 pages, answer separation, reprinting, limits, phones, how people find it, and that it does not claim a teacher review.

Usage: python tests/idiom_e2e.py <built hub> chrome|chromium|webkit [--out directory]
"""
import argparse, functools, http.server, re, tempfile, threading, unicodedata
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from pypdf import PdfReader

parser = argparse.ArgumentParser()
parser.add_argument('hub'); parser.add_argument('channel'); parser.add_argument('--out')
args = parser.parse_args()
WEBKIT = args.channel == 'webkit'  # Playwright cannot write PDF files in WebKit; the page layout is still checked.
HUB = Path(args.hub).resolve()
OUT = Path(args.out or tempfile.mkdtemp()).resolve(); OUT.mkdir(parents=True, exist_ok=True)
ROUTE = '/tools/chinese-idioms/'


class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def log_message(self, *_): pass


server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(HUB)))
threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{server.server_port}'
LAYOUT = """() => {
  const bad = [];
  document.querySelectorAll('.idiom-page').forEach((page, n) => {
    const zoom = page.getBoundingClientRect().width / page.offsetWidth, slack = 1.5 * zoom, box = page.getBoundingClientRect(), body = page.querySelector('.idiom-body').getBoundingClientRect();
    if (Math.abs(box.height / box.width - 297 / 210) > .005) bad.push([n, 'shape']);
    const parts = [...page.querySelectorAll('.idiom-head, h3, .idiom-item, .idiom-about')].map(e => [e, e.getBoundingClientRect()]);
    for (const [e, r] of parts) if (r.bottom > body.bottom + slack || r.right > body.right + slack) bad.push([n, 'outside', e.textContent.slice(0, 20)]);
    parts.forEach(([a, x], i) => { const next = parts[i + 1]; if (next && next[1].top < x.bottom - slack) bad.push([n, 'overlap', a.textContent.slice(0, 20)]); });
    for (const p of page.querySelectorAll('.idiom-item p')) for (const c of p.querySelectorAll('span, b')) { const r = c.getBoundingClientRect(); if (r.right > body.right + slack) bad.push([n, 'wide', p.textContent.slice(0, 20)]); }
    for (const gap of page.querySelectorAll('.idiom-gap')) if (gap.getClientRects().length !== 1 || gap.offsetWidth < 70) bad.push([n, 'gap']);
    // A tone mark may not touch the character that follows it.
    for (const tone of page.querySelectorAll('.idiom-zhuyin b')) { const cell = tone.closest('.idiom-cell').getBoundingClientRect(); if (tone.getBoundingClientRect().right > cell.right + 2.6 * zoom) bad.push([n, 'tone', tone.closest('.idiom-item').textContent.slice(0, 20)]); }
    for (const box of page.querySelectorAll('.idiom-write .idiom-character')) if (Math.abs(box.offsetWidth - 49) > 2 || Math.abs(box.offsetHeight - 49) > 2) bad.push([n, 'square']);
  });
  return bad;
}"""
# Labels of the answer paper. The plain word 答案 may appear in a question.
ANSWERS = ('答案：', '解析：', '答案與解析', '給家長')


def clean(text): return re.sub(r'\s+', '', unicodedata.normalize('NFKC', text))


def settle(page): expect(page.locator('#idiom-status')).to_contain_text('卷共', timeout=15000)


def make(page, band, kinds, count):
    page.locator(f'input[name=idiom-band][value={band}]').check()
    for box in page.locator('input[name=idiom-kind]').all(): box.set_checked(box.get_attribute('value') in kinds)
    page.locator(f'input[name=idiom-count][value="{count}"]').check()
    page.locator('#idiom-generate').click(); settle(page)


def show(page, part):
    page.locator(f'#idiom-{part}').click()
    expect(page.locator('#idiom-status')).to_contain_text('答案卷共' if part == 'answers' else '學生卷共')


def check(page, count, part):
    assert page.evaluate(LAYOUT) == [], (page.locator('#idiom-status').inner_text(), page.evaluate(LAYOUT)[:4])
    assert page.locator('.idiom-number').all_inner_texts() == [f'{n}.' for n in range(1, count + 1)]
    text = page.locator('.idiom-paper').inner_text(); html = page.locator('.idiom-paper').inner_html()
    assert 'undefined' not in html and 'NaN' not in html
    if part == 'student': assert not [w for w in ANSWERS if w in html], page.locator('#idiom-status').inner_text()
    else: assert text.count('答案：') == count and text.count('解析：') == count and '題目由字樹花園原創' in text and '待教師審閱' not in text


# Grades 1–2: every sentence and choice, with its zhuyin removed, is still exactly the text of the bank.
WORDS = """async () => {
  const {IDIOM_BANK: bank} = await import('/idiom-bank.js'), copy = document.querySelector('.idiom-paper').cloneNode(true), known = new Set();
  copy.querySelectorAll('.idiom-zhuyin').forEach(e => e.remove());
  for (const e of bank) for (const t of e.questionTemplates) {
    if (t.type === 'fill') known.add([...t.sentence].filter((c, i) => !t.blanks.includes(i - t.sentence.indexOf(e.term))).join(''));
    if (t.type === 'meaning') { known.add(`「${e.term}」是什麼意思？`); t.options.forEach(o => known.add(o)); }
    if (t.type === 'context') { known.add(t.prompt.replace('（　　）', '')); t.options.forEach(o => known.add(o)); }
  }
  const seen = [...copy.querySelectorAll('.idiom-sentence, .idiom-lead')].map(e => e.textContent.replace(/^（　　）/, '')).concat([...copy.querySelectorAll('.idiom-options > span')].map(e => e.textContent.slice(1).trim()));
  return seen.filter(x => !known.has(x));
}"""


def papers(page):
    names = ('fill', 'meaning', 'context')
    for i, band in enumerate(('low', 'middle', 'high')):
        for label, kinds, count in (('single', names[i:i + 1], 10), ('mixed', names, 20)):
            make(page, band, kinds, count)
            sheets = {}
            for part in ('student', 'answers'):
                show(page, part); check(page, count, part)
                if part == 'student': assert page.evaluate(WORDS) == [], (band, label, page.evaluate(WORDS)[:3])
                if part == 'student' and band == 'low': assert page.evaluate("[...document.querySelectorAll('.idiom-item .idiom-character')].every(c => c.nextElementSibling?.matches('.idiom-zhuyin'))")
                sheets[part] = page.locator('.idiom-paper').inner_text()
                pages = page.locator('.idiom-page').count()
                if WEBKIT: continue
                path = OUT / f'{band}-{label}-{part}.pdf'
                page.pdf(path=str(path), prefer_css_page_size=True, print_background=False)
                pdf = PdfReader(path); text = clean(''.join(p.extract_text() for p in pdf.pages))
                assert len(pdf.pages) == pages, (path.name, len(pdf.pages), pages)
                assert all(abs(float(p.mediabox.width) - 595) < 2 and abs(float(p.mediabox.height) - 842) < 2 for p in pdf.pages), path.name
                assert f'共{pages}頁' in text and all(f'{n}.' in text for n in range(1, count + 1)), path.name
                if part == 'student': assert not [w for w in ANSWERS if clean(w) in text], path.name
            # The student paper holds no written answer, and the words to write are really missing from it.
            for term in re.findall(r'「(....)」：', sheets['answers']):
                if 'fill' in kinds and f'「{term}」：' in sheets['answers'].split('二、')[0]: assert term not in clean(sheets['student']), term


def controls(page):
    make(page, 'middle', ('fill', 'meaning', 'context'), 15)
    code = re.search(r'C\d+-\S+', page.locator('#idiom-status').inner_text())[0]
    student = page.locator('.idiom-paper').inner_html(); show(page, 'answers'); answers = page.locator('.idiom-paper').inner_html()
    # The other part and printing keep the same questions.
    page.locator('#idiom-print-student').click(); page.wait_for_function('window.printed === 1'); assert page.locator('.idiom-paper').inner_html() == student
    page.locator('#idiom-print-answers').click(); page.wait_for_function('window.printed === 2'); assert page.locator('.idiom-paper').inner_html() == answers
    page.locator('#idiom-again').click(); expect(page.locator('#idiom-status')).to_contain_text('學生卷共'); assert code not in page.locator('#idiom-status').inner_text()
    # A changed setting blocks the old paper.
    for change in ('input[name=idiom-count][value="5"]', 'input[name=idiom-band][value=high]', 'input[name=idiom-kind][value=fill]', 'input[name=idiom-theme] >> nth=0'):
        page.locator(change).click(); expect(page.locator('.idiom-page')).to_have_count(0); expect(page.locator('#idiom-print-student')).to_be_disabled()
        if 'theme' not in change: page.locator('#idiom-generate').click(); settle(page)
    page.locator('input[name=idiom-count][value="20"]').check(); page.locator('#idiom-generate').click(); expect(page.locator('#idiom-status')).to_contain_text('最多出'); expect(page.locator('#idiom-result')).to_be_hidden()
    for box in page.locator('input[name=idiom-kind]').all(): box.uncheck()
    page.locator('#idiom-generate').click(); expect(page.locator('#idiom-status')).to_contain_text('至少選一種題型')
    # The printed number brings back the same paper after a reload, with the settings that made it.
    page.reload(); page.locator('summary', has_text='用編號重印').click()
    for bad, words in (('C1-xx', '編號不正確'), (re.sub(r'^C\d+', 'C999', code), '題庫已經更新')):
        page.locator('#idiom-code').fill(bad); page.locator('#idiom-reprint').click(); expect(page.locator('#idiom-status')).to_contain_text(words)
    page.locator('#idiom-code').fill(code); page.locator('#idiom-reprint').click(); settle(page)
    assert page.locator('.idiom-paper').inner_html() == student; show(page, 'answers'); assert page.locator('.idiom-paper').inner_html() == answers
    expect(page.locator('input[name=idiom-count][value="15"]')).to_be_checked()
    # A v4 identifier must explicitly refuse reprinting and clear both panels even after a v5 success.
    page.locator('#idiom-code').fill('C4-L710ff-00112233')
    page.locator('#idiom-reprint').click()
    expect(page.locator('#idiom-status')).to_contain_text('題庫已經更新，這個編號不能重印')
    expect(page.locator('#idiom-result')).to_be_hidden()
    for part in ('student', 'answers'):
        expect(page.locator(f'#idiom-print-{part}')).to_be_disabled()
    page.locator('#idiom-code').fill(code)
    page.locator('#idiom-reprint').click()
    settle(page)
    assert page.locator('.idiom-paper').inner_html() == student
    assert page.evaluate("Object.keys(localStorage).filter(k => /idiom/i.test(k))") == []


def phones(browser):
    for width in (360, 390, 1280):
        page = browser.new_page(viewport={'width': width, 'height': 800}); page.goto(BASE + ROUTE); make(page, 'low', ('fill', 'meaning', 'context'), 10)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), width
        small = page.evaluate("[...document.querySelectorAll('main button, main label, main summary')].filter(e => e.offsetParent && !(innerWidth > 1000 && e.closest('.tool-seo-guide')) && e.getBoundingClientRect().height < 43.5).map(e => e.textContent)")
        assert small == [], (width, small); check(page, 10, 'student')
        page.screenshot(path=str(OUT / f'page-{width}.png')); page.close()


def listed(browser):
    read = lambda name: (HUB / name).read_text(encoding='utf-8')
    for name in ('sitemap.xml', 'llms.txt', 'resources.json', 'resources/index.html', 'sw.js'): assert ROUTE in read(name), name
    assert read('index.html').count('chinese-idioms') == 2  # its card and the tool list
    html = read('tools/chinese-idioms/index.html')
    assert 'content="index, follow"' in html and f'rel="canonical" href="https://wordtreegarden.com{ROUTE}"' in html and '"FAQPage"' in html
    assert all(f'{band}年級成語' in html for band in '低中高') and '東張西望' in html and '未雨綢繆' in html
    assert '題目由字樹花園原創' in html and '沒有請學校老師正式審查' in html and '待教師審閱' not in html
    # No characters or grade 5-6 questions come along, and nothing on this page is measured until the owner approves it.
    assert not [p.name for p in HUB.rglob('character-*')] and 'chinese-characters' not in read('sitemap.xml')
    page = browser.new_page(); page.goto(BASE + '/resources/')
    page.locator(f'#chinese a[href="{ROUTE}"]').click(); page.wait_for_url('**' + ROUTE); expect(page.locator('h1')).to_have_text('成語練習單')
    assert page.evaluate('window.wtgTrack ? window.wtgTrack.enabled : false') is False
    page.emulate_media(media='print'); assert page.locator('.tool-seo-guide').is_hidden(); page.close()
    # A file that does not arrive leaves a message, not an empty form.
    fresh = browser.new_context(service_workers='block'); tab = fresh.new_page(); tab.route('**/idiom-layout.js', lambda r: r.abort()); tab.goto(BASE + ROUTE)
    expect(tab.locator('#idiom-bands')).to_contain_text('重新整理'); expect(tab.locator('#idiom-generate')).to_be_disabled(); fresh.close()


with sync_playwright() as p:
    browser = p.webkit.launch() if WEBKIT else p.chromium.launch(channel=None if args.channel == 'chromium' else args.channel)
    context = browser.new_context(viewport={'width': 1280, 'height': 900}, service_workers='block')
    context.add_init_script('window.printed = 0; window.print = () => { window.printed += 1; };')
    page = context.new_page(); problems = []
    page.on('pageerror', lambda e: problems.append(str(e))); page.on('console', lambda m: problems.append(m.text) if m.type == 'error' else None)
    page.on('request', lambda r: None if r.url.startswith((BASE, 'data:', 'blob:')) else problems.append(r.url))
    page.goto(BASE + ROUTE)
    papers(page); controls(page); phones(browser); listed(browser)
    assert problems == [], problems[:5]
    browser.close()
print(f'PASS idiom page: 12 papers{"" if WEBKIT else " as PDF"}, reprint, limits, 360/390/1280, listed without claiming a teacher review ({args.channel}) -> {OUT}')
