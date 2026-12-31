"""Math exam page: 12 textbook choices, A4 pages, answer separation, printing, phones, in-app browsers, not listed.

Usage: python tests/math_exam_e2e.py <hub directory> chrome|msedge|chromium|webkit [--group controls|papers|units|phones|drills] [--out directory]
Without --group every group runs. The groups are independent, so they can run at the same time.
"""
import argparse, functools, http.server, json, re, tempfile, threading, unicodedata
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from pypdf import PdfReader

GROUPS = ('controls', 'papers', 'units', 'phones', 'drills')
parser = argparse.ArgumentParser()
parser.add_argument('hub'); parser.add_argument('channel'); parser.add_argument('--group', choices=GROUPS); parser.add_argument('--out')
parser.add_argument('--wide', action='store_true', help='wider letters, like the fonts on some devices')
parser.add_argument('--grade', type=int, choices=(1, 2, 3, 4, 5, 6), help='papers and units of one grade, so grades can run side by side')
args = parser.parse_args()
WEBKIT = args.channel == 'webkit'  # Playwright cannot write PDF files in WebKit; the page layout is still checked.
HUB = Path(args.hub).resolve()
OUT = Path(args.out or tempfile.mkdtemp()).resolve(); OUT.mkdir(parents=True, exist_ok=True)
BOOKS = [(p, g, s) for grades in ((1, 2), (3, 4), (5, 6)) for p in ('kang-xuan', 'nan-yi', 'han-lin') for g in grades for s in (1, 2)]


class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'  # keeps connections open, so tests side by side do not run out of ports

    def handle(self):
        # WebKit on Windows can reset idle HTTP/1.1 connections as the context closes.
        try:
            super().handle()
        except (ConnectionResetError, ConnectionAbortedError, BrokenPipeError):
            pass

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
    for (const item of page.querySelectorAll('.math-item-body, .math-context')) {
      const r = item.getBoundingClientRect(), rows = [...item.children].map(e => e.getBoundingClientRect());
      for (const child of item.querySelectorAll('svg, span, p, table')) { const c = child.getBoundingClientRect(); if (c.right > r.right + 1.5 || c.bottom > r.bottom + 1.5) bad.push([n, 'wide', item.textContent.slice(0, 30)]); }
      rows.forEach((a, i) => { if (i && a.top < rows[i - 1].bottom - 1) bad.push([n, 'rows', item.textContent.slice(0, 30)]); });
    }
  });
  return bad;
}"""
ANSWER_WORDS = ['答案：', '答案與評分', '給分', '想法：', '也算對', '常見錯誤', '考卷種子', '學習內容']


LAYOUT_PROBLEMS = []  # reported together at the end of each group


def pick(page, name, value): page.locator(f'input[name=math-{name}][value="{value}"]').check()


def choose(page, book, scope='final', count=20, level='mixed', units=None):
    for name, value in zip(('publisher', 'grade', 'semester'), book): pick(page, name, value)
    pick(page, 'range', scope); pick(page, 'count', count); pick(page, 'level', level)
    if units is not None:
        for box in page.locator('#math-units input:not(:disabled)').all(): box.set_checked(box.get_attribute('value') in units)


def make(page):
    page.locator('#math-generate').click()
    expect(page.locator('#math-status')).to_contain_text('學生卷共', timeout=20000)


def show(page, part):
    page.locator(f'#math-{part}').click()
    expect(page.locator('#math-status')).to_contain_text('答案卷共' if part == 'answers' else '學生卷共', timeout=20000)


def check(page, part, where):
    bad = page.evaluate(LAYOUT)
    if bad: LAYOUT_PROBLEMS.append((where, part, bad[:3]))
    html = page.locator('.math-paper').inner_html(); assert 'undefined' not in html and 'NaN' not in html, where
    if part == 'answers':
        assert '常見錯誤' in html, where
        return
    assert not [w for w in ANSWER_WORDS if w in html], (where, 'answer text on the student paper')
    labels = page.locator('.math-paper [aria-label]').evaluate_all('list => list.map(e => e.getAttribute("aria-label"))')
    assert not [x for x in labels if re.search(r'\d|undefined', x) and not re.fullmatch(r'(\d+ 又 )?\d+ 分之 \d+', x)], (where, labels)


# Replay the seed printed on the answer sheet and compare both rendered papers.
PAPER_ROWS = """answers => {
  const clean = value => value.normalize('NFKC').replace(/\\s+/g, '');
  const paper = document.querySelector('.math-paper');
  const rows = [...paper.querySelectorAll('.math-item')].map(row => ({
    number: row.querySelector('.math-number').textContent,
    ...(answers ? {
      answer: clean(row.querySelector('.math-key').textContent),
      solution: clean(row.querySelector('.math-key + p').textContent),
    } : {prompt: clean(row.querySelector('.math-prompt').textContent)}),
  }));
  return {rows, id: paper.querySelector('.math-foot span').textContent};
}"""


def check_pair(page, student, where):
    model = page.evaluate(r"""async () => {
      const {generateMathExam} = await import('/math-engine.js');
      const {answerText} = await import('/math-layout.js');
      const {rich} = await import('/math-draw.js');
      const checked = name => document.querySelector('[name=math-' + name + ']:checked').value;
      const seed = document.querySelector('.math-paper').textContent.match(/考卷種子：([0-9a-f]{8})/)[1];
      const units = [...document.querySelectorAll('#math-units input:checked')].map(input => input.value);
      const exam = generateMathExam({
        publisher: checked('publisher'), grade: Number(checked('grade')),
        level: checked('level'), count: Number(checked('count')), units,
      }, seed);
      const clean = value => {
        const fragment = document.createElement('span');
        fragment.append(...rich(value));
        return fragment.textContent.normalize('NFKC').replace(/\s+/g, '');
      };
      const studentRows = [], answerRows = [];
      for (const {items} of exam.blocks) items.forEach((item, i) => {
        const number = item.number + '.';
        const sub = items.length > 1 ? '（' + (i + 1) + '）' : '';
        studentRows.push({number, prompt: clean(sub + item.prompt + '（' + item.points + ' 分）')});
        answerRows.push({number, answer: clean('答案：' + answerText(item)), solution: clean('想法：' + item.solution.join('　'))});
      });
      return {id: '考卷編號 ' + exam.examId, studentRows, answerRows};
    }""")
    answers = page.evaluate(PAPER_ROWS, True)
    assert student['id'] == answers['id'] == model['id'], (where, 'paper number mismatch')
    assert student['rows'] == model['studentRows'], (where, 'student question mismatch')
    assert answers['rows'] == model['answerRows'], (where, 'answer or solution mismatch')


def drills(page, browser):
    for width in (1360, 390, 360):
        page.set_viewport_size({'width': width, 'height': 900})
        choose(page, ('kang-xuan', 6, 1), count=40)
        pick(page, 'mode', 'drill')
        assert page.locator('input[name=math-grade]:visible').count() == 2
        assert page.locator('input[name=math-count]').count() == 2
        page.locator('#math-generate').click()
        expect(page.locator('#math-status')).to_contain_text('請先選一項')
        for grade, drill in [(1, 'mix10'), (1, 'mix18'), (2, 'mix2')]:
            pick(page, 'grade', grade)
            pick(page, 'drill', drill)
            for count in (10, 20):
                pick(page, 'count', count)
                make(page)
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
                student = page.evaluate(PAPER_ROWS, False)
                assert len(set(row['prompt'] for row in student['rows'])) == count
                for part in ('student', 'answers'):
                    show(page, part)
                    where = (width, drill, count, part)
                    check(page, part, where)
                    expect(page.locator('.math-head h2')).to_contain_text('數學計算練習單')
                    if part == 'answers':
                        key = page.evaluate(PAPER_ROWS, True)
                        assert student['id'] == key['id']
                        for q, k in zip(student['rows'], key['rows'], strict=True):
                            a, op, b = re.search(r'(\d+)([+-])(\d+)', q['prompt']).groups()
                            result = int(a) + int(b) if op == '+' else int(a) - int(b)
                            assert k['number'] == q['number'] and k['answer'] == f'答案:{result}', where
                    calls = page.evaluate('window.printed')
                    page.locator('#math-print-' + part).click()
                    assert page.evaluate('window.printed') == calls + 1
                    page.emulate_media(media='print')
                    assert page.evaluate("""() => [...document.querySelectorAll('.math-body')].every(
                        el => el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1)"""), where
                    if not WEBKIT and count == 20:
                        path = OUT / f'drill-{width}-{drill}-{part}.pdf'
                        page.pdf(path=path, prefer_css_page_size=True, print_background=False)
                        sheets = PdfReader(path).pages
                        assert len(sheets) == page.locator('.math-page').count(), where
                        assert all(abs(float(sheet.mediabox.width) - 595) < 2 and
                                   abs(float(sheet.mediabox.height) - 842) < 2 for sheet in sheets)
                    page.emulate_media(media='screen')
                page.locator('#math-again').click()
                expect(page.locator('#math-status')).to_contain_text('學生卷共')
                assert page.evaluate(PAPER_ROWS, False)['id'] != student['id']
        pick(page, 'publisher', 'nan-yi')
        expect(page.locator('#math-result')).to_be_hidden()
        assert page.locator('input[name=math-drill]:checked').count() == 0
        pick(page, 'mode', 'unit')
        expect(page.locator('#math-units')).to_be_visible()
        assert page.locator('input[name=math-count]').count() == 4
        choose(page, ('han-lin', 5, 2))
        make(page)


def controls(page, browser):
    assert page.locator('meta[name=robots]').get_attribute('content') == 'index, follow'
    page.locator('#math-generate').click(); expect(page.locator('#math-status')).to_contain_text('請先勾選')
    expect(page.locator('#math-result')).to_be_hidden()
    seen, total_units = set(), 0
    for book in BOOKS:
        choose(page, book, 'midterm')
        boxes, marked = page.locator('#math-units input'), page.locator('#math-units input:checked'); total = boxes.count()
        total_units += total
        expected = boxes.evaluate_all('l => l.slice(0, Math.ceil(l.length / 2)).filter(e => !e.disabled).map(e => e.value)')
        assert marked.evaluate_all('l => l.map(e => e.value)') == expected, (book, total)
        assert all(v.startswith(f'{book[2]}-') for v in boxes.evaluate_all('l => l.map(e => e.value)')), book
        pick(page, 'range', 'final'); assert marked.count() == page.locator('#math-units input:not(:disabled)').count()
        seen.add(page.locator('#math-units').inner_text())
        pick(page, 'range', 'custom'); assert marked.count() == 0 and boxes.count() > total
        pick(page, 'range', 'unit'); assert marked.count() == 0 and boxes.count() == total
    assert len(BOOKS) == 36 and total_units == 332 and len(seen) == 36
    choose(page, ('kang-xuan', 5, 1), 'midterm')
    disabled = page.locator('#math-units input[value="1-4"]')
    assert disabled.is_disabled() and not disabled.is_checked()
    assert '第 4 單元：擴分、約分與通分（還沒有題目）' in disabled.locator('..').inner_text()
    assert page.locator('#math-units input:checked').evaluate_all('l => l.map(e => e.value)') == ['1-1', '1-2', '1-3', '1-5']
    choose(page, ('kang-xuan', 5, 1), 'unit', 10, 'mixed', ['1-2'])
    expect(page.locator('#math-ratio')).to_have_text('基礎／應用／資料／推理：4：4：0：2')
    choose(page, BOOKS[8], 'final', 10, 'hard')
    for word in ('翰林', '一年級', '上學期', '挑戰', '10 題'): expect(page.locator('#math-settings')).to_contain_text(word)

    # Printing keeps the paper, a new paper changes it, a changed setting blocks printing.
    make(page); before = page.locator('.math-paper').inner_text()
    page.locator('#math-print-answers').click(); page.wait_for_function('window.printed === 1')
    assert '常見錯誤' in page.locator('.math-paper').inner_text()
    page.locator('#math-print-student').click(); page.wait_for_function('window.printed === 2')
    assert page.locator('.math-paper').inner_text() == before
    page.locator('#math-again').click(); page.wait_for_function('text => document.querySelector(".math-foot")?.innerText && document.querySelector(".math-paper").innerText !== text', arg=before)
    expect(page.locator('#math-status')).to_contain_text('學生卷共')
    for change in (lambda: page.locator('#math-units input').first.uncheck(), lambda: pick(page, 'level', 'easy'), lambda: pick(page, 'count', 20), lambda: pick(page, 'publisher', 'nan-yi'), lambda: pick(page, 'semester', 2), lambda: pick(page, 'grade', 2)):
        change(); expect(page.locator('.math-page')).to_have_count(0); expect(page.locator('#math-print-student')).to_be_disabled(); make(page)
    # Only the book and the grade are remembered, never the paper.
    assert page.evaluate("Object.entries(localStorage).filter(([k]) => /math/i.test(k)).map(([k, v]) => [k, Object.keys(JSON.parse(v)).sort().join()])") == [['wtg-math-last', 'grade,publisher']]
    assert 'math' not in page.evaluate('document.cookie')
    # The funnel: one start, then papers made and prints asked for. Settings and questions are not sent.
    events = page.evaluate("window.wtgTrack.buffer.map(e => [e.name, e.props])")
    assert events[0] == ['pageview', {'route': 'math_exam'}] and [e for e in events if e[0] == 'tool_start'] == [['tool_start', {'tool': 'math_exam', 'via': 'textbook'}]], events
    assert [e for e in events if e[0] == 'print_request'] == [['print_request', {'tool': 'math_exam', 'method': 'print_dialog'}]] * 2
    assert {json.dumps(p, sort_keys=True) for n, p in events if n == 'tool_generate'} == {'{"source": "textbook", "tool": "math_exam"}'}
    assert ['generate_blocked', {'tool': 'math_exam', 'reason': 'empty'}] in events
    # A file that does not arrive leaves a message, not an empty form.
    fresh = browser.new_context(service_workers='block'); tab = fresh.new_page(); tab.route('**/math-layout.js', lambda r: r.abort()); tab.goto(URL)
    expect(tab.locator('#math-publishers')).to_contain_text('重新整理'); expect(tab.locator('#math-generate')).to_be_disabled(); fresh.close()
    page.reload(); expect(page.locator('input[name=math-publisher][value=nan-yi]')).to_be_checked(); expect(page.locator('input[name=math-grade][value="2"]')).to_be_checked()
    # Parents and search engines can find the tool, and the page text names the units of every grade.
    for name in ('index.html', 'sitemap.xml', 'llms.txt', 'resources.json', 'resources/index.html'):
        assert '/tools/math-exam/' in (HUB / name).read_text(encoding='utf-8'), name
    html = (HUB / 'tools/math-exam/index.html').read_text(encoding='utf-8')
    assert 'content="index, follow"' in html and 'rel="canonical" href="https://wordtreegarden.com/tools/math-exam/"' in html and '"FAQPage"' in html
    assert all(f'{g}年級數學考卷可以出的單元' in html for g in '一二三四五六') and '題目待教師審閱' in html
    page.emulate_media(media='print')
    assert page.locator('.week-plan').is_hidden() and page.locator('.tool-seo-guide').is_hidden()
    page.emulate_media(media='screen')


def papers(page, _):
    levels, report = ('mixed', 'easy', 'medium', 'hard'), []
    for i, book in enumerate(b for b in BOOKS if args.grade in (None, b[1])):
        for k, count in enumerate((10, 10) if book[1] >= 5 else (10, 20, 30, 40)):
            choose(page, book, 'midterm' if k % 2 else 'final', count, levels[(i + k) % 4]); make(page)
            for part in ('student', 'answers'):
                show(page, part); check(page, part, (book, count))
                pages = page.locator('.math-page').count()
                if part == 'student':
                    assert page.locator('.math-item').count() == count
                    student = page.evaluate(PAPER_ROWS, False)
                    if i == 0 and k == 0:
                        page.locator('.math-paper').evaluate("paper => { const leak = document.createElement('span'); leak.id = 'r5-injected-leak'; leak.hidden = true; leak.textContent = '答案：8'; paper.append(leak); }")
                        try:
                            check(page, 'student', (book, count))
                        except AssertionError as exc:
                            assert 'answer text on the student paper' in str(exc), exc
                        else:
                            raise AssertionError('an answer embedded in student HTML passed the check')
                        finally:
                            page.locator('#r5-injected-leak').evaluate('el => el.remove()')
                    smallest = page.locator('.math-prompt').first.evaluate('e => parseFloat(getComputedStyle(e).fontSize)'); assert smallest >= 18.6, smallest
                else:
                    check_pair(page, student, (book, count))
                    if i == 0 and k == 0:
                        key = page.locator('.math-key').first
                        current = re.sub(r'\s+', '', unicodedata.normalize('NFKC', key.text_content()))
                        replacement = '答案：1' if current == '答案:0' else '答案：0'
                        original = key.evaluate('(el, answer) => { const html = el.innerHTML; el.textContent = answer; return html; }', replacement)
                        try:
                            check_pair(page, student, (book, count))
                        except AssertionError as exc:
                            assert 'answer or solution mismatch' in str(exc), exc
                        else:
                            raise AssertionError('a substituted answer passed the paper pair check')
                        finally:
                            key.evaluate('(el, html) => { el.innerHTML = html; }', original)
                if k != i % 4 or WEBKIT: continue
                path = OUT / f'{"-".join(map(str, book))}-{count}-{part}.pdf'
                page.pdf(path=path, prefer_css_page_size=True, print_background=False)
                pdf = PdfReader(path)
                # Chrome writes some characters as look-alike radicals; NFKC restores them.
                text = re.sub(r'\s+', '', unicodedata.normalize('NFKC', ''.join(x.extract_text() for x in pdf.pages)))
                words = [unicodedata.normalize('NFKC', w) for w in ANSWER_WORDS]
                assert len(pdf.pages) == pages, (path.name, len(pdf.pages), pages)
                assert all(abs(float(x.mediabox.width) - 595) < 2 and abs(float(x.mediabox.height) - 842) < 2 for x in pdf.pages)
                assert (not any(w in text for w in words)) if part == 'student' else all(w in text for w in words), path.name
                report.append((path.stem, pages))
    print(report, flush=True)


def units(page, _):
    # Every unit alone, so every figure is measured on a real page.
    done = 0
    for book in [b for b in BOOKS if args.grade in (None, b[1])]:
        choose(page, book, 'unit', 10); ids = page.locator('#math-units input:not(:disabled)').evaluate_all('l => l.map(e => e.value)')
        for i, unit in enumerate(ids):
            choose(page, book, 'unit', 20 if i % 2 else 10, 'mixed', [unit])
            page.locator('#math-generate').click()
            expect(page.locator('#math-status')).to_contain_text(re.compile('學生卷共|目前最多可以出'), timeout=20000)
            if '目前最多可以出' in page.locator('#math-status').inner_text():
                assert book[1] >= 5 and page.locator('#math-result').is_hidden(), (book, unit)
                continue
            check(page, 'student', (book, unit))
            show(page, 'answers'); check(page, 'answers', (book, unit)); done += 1
    print('units', done, flush=True)


def phones(page, browser):
    for width in (360, 390):
        page.set_viewport_size({'width': width, 'height': 800}); choose(page, BOOKS[3], 'final', 20); make(page)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), width
        assert page.locator('.math-page').first.evaluate('e => e.getBoundingClientRect().width <= innerWidth'), width
        assert page.locator('.math-controls label, .math-controls button').evaluate_all('l => l.every(e => !e.offsetHeight || e.offsetHeight >= 44)'), width
        check(page, 'student', width)
        if WEBKIT: continue
        path = OUT / f'phone-{width}.pdf'; page.pdf(path=path, prefer_css_page_size=True)
        assert len(PdfReader(path).pages) == page.locator('.math-page').count()
        # A phone may ignore our page margins, shrink the sheet to its own width and add a header and footer line.
        rules = page.evaluate_handle("() => { const out = []; for (const sheet of document.styleSheets) for (let i = sheet.cssRules.length - 1; i >= 0; i--) if (sheet.cssRules[i].type === CSSRule.PAGE_RULE) { out.push([sheet, i, sheet.cssRules[i].cssText]); sheet.deleteRule(i); } return out; }")
        page.pdf(path=path, format='A4', scale=.939, margin={'top': '14mm', 'bottom': '14mm', 'left': '6.35mm', 'right': '6.35mm'})
        assert len(PdfReader(path).pages) == page.locator('.math-page').count(), ('phone margins', len(PdfReader(path).pages))
        rules.evaluate('out => out.reverse().forEach(([sheet, i, text]) => sheet.insertRule(text, i))')
    for name, agent in {'LINE': ' Line/14.0.0', 'Facebook': ' [FBAN/FB4A;FBAV/480.0.0.0;]'}.items():
        phone = browser.new_context(viewport={'width': 390, 'height': 800}, is_mobile=True, has_touch=True,
                                    user_agent='Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0 Mobile Safari/537.36' + agent)
        phone.add_init_script('window.printed = 0; window.print = () => { window.printed++; };')
        tab = phone.new_page(); tab.goto(URL, wait_until='networkidle'); choose(tab, BOOKS[0], 'final', 10); make(tab)
        tab.locator('#math-print-student').click(); tab.wait_for_timeout(300)
        assert tab.evaluate('window.printed') == 0, name
        assert re.search('瀏覽器', tab.locator('body').inner_text()), name
        phone.close()


with sync_playwright() as p:
    browser = p.webkit.launch() if WEBKIT else p.chromium.launch(**({} if args.channel == 'chromium' else {'channel': args.channel}))
    for group in [args.group] if args.group else GROUPS:
        context = browser.new_context(viewport={'width': 1360, 'height': 900})
        context.add_init_script('window.printed = 0; window.print = () => { window.printed++; };')
        page = context.new_page(); errors, outside = [], []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' and 'Content Security' in m.text else None)
        page.on('request', lambda r: None if r.url.startswith(URL.split('/tools')[0]) or r.url.startswith(('data:', 'blob:')) else outside.append(r.url))
        page.goto(URL, wait_until='networkidle')
        if args.wide: page.add_style_tag(content='.math-paper { letter-spacing:.05em; }')
        globals()[group](page, browser)
        assert not LAYOUT_PROBLEMS, '\n'.join(map(str, LAYOUT_PROBLEMS[:60]))
        assert not errors, errors
        assert not outside, outside
        context.close(); print(group.upper(), 'PASS', flush=True)
    browser.close()

server.shutdown()
server.server_close()
