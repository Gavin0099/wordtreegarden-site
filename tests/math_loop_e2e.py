"""Offline prototype: paper -> marks -> retest with new questions -> new marks, by clicking the page.

Usage: python tests/math_loop_e2e.py chrome|chromium|webkit [--out directory]
"""
import argparse, functools, http.server, re, tempfile, threading
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('channel'); parser.add_argument('--out')
args = parser.parse_args()
WEBKIT = args.channel == 'webkit'
ROOT = Path(__file__).resolve().parents[1]
OUT = Path(args.out or tempfile.mkdtemp()).resolve(); OUT.mkdir(parents=True, exist_ok=True)


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.mjs': 'text/javascript', '.js': 'text/javascript'}

    def log_message(self, *_): pass


class Server(http.server.ThreadingHTTPServer): request_queue_size = 128


server = Server(('127.0.0.1', 0), functools.partial(Handler, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{server.server_port}/prototypes/math-loop/index.html'
ANSWERS = ['答案：', '給分', '想法：', '也算對', '常見錯誤', '考卷種子']


def message(page, text): expect(page.locator('#message')).to_contain_text(text)
def state(page, skill): return page.locator(f'[data-skill={skill}]').get_attribute('data-state')
def papers(page): return page.locator('#papers button')


def login(page, family='a', child='an'):
    page.locator(f'#sign-in-{family}').click(); page.locator('#child').select_option(child)


def mark(page, value, skill=None):
    """Marks every question, or only those of one skill, with the same mark."""
    for row in page.locator('#marks fieldset').all():
        if skill is None or skill in row.inner_text(): row.get_by_label(value, exact=True).check()


def prompts(page): return page.locator('#preview .math-item').all_inner_texts()


def pages_ok(page):
    bad = page.evaluate("""() => [...document.querySelectorAll('#preview .math-page')].flatMap((p, n) => {
      const body = p.querySelector('.math-body'), r = p.getBoundingClientRect(), b = body.getBoundingClientRect();
      const out = Math.abs(r.height / r.width - 297 / 210) > .01 ? [[n, 'shape']] : [];
      if (body.scrollHeight > body.clientHeight + 1) out.push([n, 'overflow']);
      for (const e of p.querySelectorAll('.math-item')) { const q = e.getBoundingClientRect(); if (q.bottom > b.bottom + 1 || q.right > b.right + 1) out.push([n, e.textContent.slice(0, 20)]); }
      return out; })""")
    assert not bad, bad
    assert page.locator('#preview .math-page').count() >= 2


def loop(page):
    login(page); page.locator('#start').click(); message(page, '學生卷')
    expect(papers(page)).to_have_count(1); assert page.locator('#marks fieldset').count() == 10
    pages_ok(page); first = prompts(page)
    assert not [w for w in ANSWERS if w in page.locator('#preview').inner_text()]
    assert all(state(page, s) == 'unassessed' for s in ('chain', 'share', 'table', 'back'))
    expect(page.locator('#retest')).to_be_disabled()
    if not WEBKIT: page.pdf(path=OUT / 'first-student.pdf', prefer_css_page_size=True)
    page.locator('#show-answers').click(); message(page, '答案卷'); pages_ok_answers(page)
    if not WEBKIT: page.pdf(path=OUT / 'first-answers.pdf', prefer_css_page_size=True)

    # Partly right and not marked yet are not evidence.
    mark(page, '部分對'); page.locator('#save').click(); message(page, '已儲存')
    assert all(state(page, s) == 'unassessed' for s in ('chain', 'share', 'table', 'back'))
    mark(page, '對'); mark(page, '錯', '讀表後分兩步計算'); page.locator('#save').click()
    assert state(page, 'table') == 'review' and state(page, 'share') == 'seen'
    page.screenshot(path=OUT / f'review-{args.channel}.png', full_page=True)

    page.locator('#retest').click(); expect(papers(page)).to_have_count(2); message(page, '學生卷'); pages_ok(page)
    second = prompts(page); assert not set(strip(first)) & set(strip(second)), 'the retest repeats a question'
    assert not [w for w in ANSWERS if w in page.locator('#preview').inner_text()]
    if not WEBKIT: page.pdf(path=OUT / 'retest-student.pdf', prefer_css_page_size=True)
    assert state(page, 'table') == 'review', 'printing a retest is not evidence'
    mark(page, '對'); page.locator('#save').click(); message(page, '已儲存')
    assert state(page, 'table') == 'retested'
    # A corrected mark takes the state back.
    mark(page, '錯', '讀表後分兩步計算'); page.locator('#save').click(); message(page, '已儲存')
    assert state(page, 'table') == 'review'


def strip(items): return [re.sub(r'^\d+\.\s*|（\d+ 分）|\s', '', x) for x in items]


def pages_ok_answers(page):
    text = page.locator('#preview').inner_text(); assert '答案：' in text and '給分' in text


def isolation(page):
    old = page.locator('#papers button').first.inner_text()
    page.locator('#child').select_option('he')
    for box in ('#papers', '#preview', '#marks'): expect(page.locator(box)).to_be_empty()
    assert state(page, 'table') == 'unassessed'
    page.locator('#sign-in-b').click(); page.locator('#child').select_option('qing')
    expect(page.locator('#papers')).to_be_empty()
    login(page); expect(papers(page)).to_have_count(2); assert papers(page).first.inner_text() == old
    papers(page).first.click(); message(page, '學生卷')
    for way, text in (('#sign-out', '已登出'), ('#expire', '過期')):
        login(page); papers(page).first.click(); message(page, '學生卷'); page.locator(way).click(); message(page, text)
        for box in ('#papers', '#preview', '#marks', '#status'): expect(page.locator(box)).to_be_empty()
        expect(page.locator('#start')).to_be_disabled(); expect(page.locator('#print')).to_be_disabled()
    # Unsaved marks go when the login ends, and the page says so. A save while the paper is still being drawn keeps printing possible.
    login(page); papers(page).first.click(); message(page, '學生卷'); mark(page, '錯'); page.locator('#expire').click(); message(page, '還沒儲存的批改沒有保留')
    login(page); page.evaluate("() => { document.querySelector('#papers button').click(); document.querySelector('#save').click(); }"); expect(page.locator('#print')).to_be_enabled()
    # Leaving a drawing half way must not bring the old child's paper back.
    login(page); page.evaluate("() => { document.querySelector('#papers button').click(); const c = document.querySelector('#child'); c.value = 'he'; c.dispatchEvent(new Event('change')); }")
    page.wait_for_timeout(400); expect(page.locator('#preview')).to_be_empty(); expect(page.locator('#papers')).to_be_empty()


def grade4(page):
    """Grade 4 has its own abilities; two wrong ones point at an earlier ability that has no record yet."""
    login(page, 'b', 'qing'); page.locator('#grade').select_option('4')
    assert page.locator('#publisher option').count() == 3 and page.locator('#status article').count() == 6
    page.locator('#publisher').select_option('kang-xuan')
    for _ in range(12):
        page.locator('#start').click(); message(page, '學生卷')
        if page.locator('#marks').inner_text().count('這題看的能力：連除') > 1: break
        login(page, 'b', 'qing')
    else: raise AssertionError('no paper with two questions of the ability')
    pages_ok(page); mark(page, '錯', '這題看的能力：連除'); page.locator('#save').click(); message(page, '已儲存')
    assert state(page, 'twice') == 'review'
    lines = page.locator('#suggest li'); expect(lines).to_have_count(2)
    assert lines.nth(0).get_attribute('data-action') == 'check' and '先加減再平分' in lines.nth(0).inner_text() and '題' in lines.nth(0).inner_text()
    page.screenshot(path=OUT / f'grade4-{args.channel}.png', full_page=True)
    count = papers(page).count(); page.locator('#retest').click(); expect(papers(page)).to_have_count(count + 1); message(page, '學生卷'); assert '連除' in page.locator('#marks').inner_text()
    mark(page, '錯')
    page.once('dialog', lambda dialog: dialog.dismiss())
    page.locator('#grade').select_option('3')
    expect(page.locator('#grade')).to_have_value('4')
    expect(page.locator('#marks input:checked').first).to_have_value('wrong')
    page.once('dialog', lambda dialog: dialog.accept())
    page.locator('#grade').select_option('3'); expect(page.locator('#suggest li')).to_have_count(0); assert page.locator('#publisher option').count() == 2

    for box in ('#papers', '#marks', '#preview'):
        expect(page.locator(box)).to_be_empty()
    for button in ('#print', '#save', '#retest'):
        expect(page.locator(button)).to_be_disabled()
    page.locator('#grade').select_option('4')
    expect(papers(page)).to_have_count(count + 1)
    assert state(page, 'twice') == 'review'
    papers(page).last.click()
    message(page, '學生卷')
    expect(page.locator('#marks input[value=unmarked]:checked')).to_have_count(10)


def desk(page):
    page.goto(URL.replace('math-loop', 'practice-desk'))
    tasks = page.locator('[data-task]'); expect(tasks).to_have_count(3)
    zh = page.locator('[data-task=zh]'); assert '5 題' in zh.inner_text()
    page.locator('#size').select_option('small'); assert '4 題' in zh.inner_text()
    page.locator('[data-skip=math]').check(); expect(page.locator('#notes')).to_contain_text('先不做'); expect(page.locator('[data-skip=math]')).to_be_checked()
    assert '答對率：不計算' in page.locator('#week').inner_text() and '未批改：1' in page.locator('#week').inner_text()
    page.screenshot(path=OUT / f'desk-{args.channel}.png', full_page=True)
    page.locator('#child').select_option('he'); expect(tasks).to_have_count(0); expect(page.locator('#week')).to_contain_text('尚未評估'); assert '彩虹' not in page.content()
    page.locator('#child').select_option('yu'); expect(page.locator('#week')).to_contain_text('讀不到')
    page.locator('#child').select_option('an'); expect(tasks).to_have_count(3); expect(page.locator('[data-skip=math]')).not_to_be_checked()


def fits(page, width):
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), f'{width}: sideways scroll'
    small = page.evaluate("[...document.querySelectorAll('button, label:has(input), select, summary')].filter(e => e.offsetHeight && e.offsetHeight < 44).map(e => e.id || e.textContent)")
    assert not small, small


with sync_playwright() as p:
    browser = p.webkit.launch() if WEBKIT else p.chromium.launch(**({} if args.channel == 'chromium' else {'channel': args.channel}))
    for width in (1280, 390, 360):
        context = browser.new_context(viewport={'width': width, 'height': 800}); page = context.new_page()
        errors, outside = [], []
        page.on('pageerror', lambda e: errors.append(str(e))); page.on('request', lambda r: outside.append(r.url) if not r.url.startswith((URL.split('/prototypes')[0], 'data:', 'blob:')) else None)
        page.goto(URL); loop(page)
        fits(page, width)
        isolation(page); grade4(page); fits(page, width); desk(page); fits(page, width)
        kept = page.evaluate('[localStorage.length, sessionStorage.length, document.cookie]')
        assert kept == [0, 0, ''] and not errors and not outside, (kept, errors, outside)
        context.close()
    browser.close()
print(f'{args.channel}: paper, marks, retest, isolation, grade 4, plan and week at 1280, 390 and 360: PASS ({OUT})')
