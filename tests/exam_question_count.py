"""A long word list can be asked a part at a time: the chosen number is drawn at random, words not asked
yet come first, 20 questions share a page, answers match the paper, and a drawn paper is never offered
as a link that would open a different one."""
import functools
import http.server
import sys
import threading

from playwright.sync_api import expect, sync_playwright

ROOT, CHANNEL = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else 'chromium'
Z = dict(zip('甲乙丙丁戊己庚辛壬癸', 'ㄐㄧㄚˇ ㄧˇ ㄅㄧㄥˇ ㄉㄧㄥ ㄨˋ ㄐㄧˇ ㄍㄥ ㄒㄧㄣ ㄖㄣˊ ㄍㄨㄟˇ'.split()))
WORDS = [f'{a}{b} {Z[a]} {Z[b]}' for a in Z for b in Z] + [f'甲{a}丙{b} {Z["甲"]} {Z[a]} {Z["丙"]} {Z[b]}' for a, b in zip('甲乙丙丁戊己', '己戊丁丙乙甲')]
ASKED = """() => [...document.querySelectorAll('#pages .question')].map(q => [...q.querySelectorAll('.cell')].map(c => c.querySelector('.character').textContent.trim()).join(''))"""


class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def log_message(self, *args):
        pass


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128


server = Server(('127.0.0.1', 0), functools.partial(Handler, directory=ROOT))
threading.Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as p:
    browser = p.webkit.launch() if CHANNEL == 'webkit' else p.chromium.launch(channel=None if CHANNEL == 'chromium' else CHANNEL)
    page = browser.new_context(service_workers='block', viewport={'width': 1280, 'height': 900}).new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(f'http://127.0.0.1:{server.server_port}/tools/chinese-exam/?source=custom')
    status, questions = page.locator('#status'), page.locator('#pages .question')
    page.locator('#words').fill('\n'.join(WORDS))
    page.locator('#type').select_option('mixed')
    page.locator('#generate').click()
    expect(questions).to_have_count(106)
    expect(page.locator('#pages .sheet')).to_have_count(6)
    assert page.evaluate("[...document.querySelectorAll('.sheet')].map(s => s.querySelectorAll('.question').length)") == [20] * 5 + [6]
    # The preview looks like the printed page: the questions fill it.
    fill = page.evaluate("(() => { const s = document.querySelector('.sheet').getBoundingClientRect(), q = document.querySelector('.questions').getBoundingClientRect(); return q.height / s.height; })()")
    assert fill > .55, fill

    page.locator('#limit').select_option('20')
    expect(questions).to_have_count(0)  # an older paper never stays beside a new choice
    seen = set()
    for _ in range(5):
        page.locator('#generate').click()
        expect(status).to_contain_text('已從 106 個詞語隨機抽出 20 題')
        expect(page.locator('#pages .sheet')).to_have_count(1)
        child = page.evaluate(ASKED)
        page.locator('#answers').click()
        words = page.evaluate(ASKED)
        assert len(words) == 20 and not seen & set(words), 'a word came back too early'
        assert all(len(c) <= len(w) and all(x in w for x in c) for c, w in zip(child, words)), 'answers belong to another paper'
        seen |= set(words)
        page.locator('#child').click()
    assert seen < {w.split()[0] for w in WORDS} and len(seen) == 100
    page.locator('#generate').click()
    page.locator('#answers').click()
    assert {w.split()[0] for w in WORDS} - seen <= set(page.evaluate(ASKED)), 'the last six come first'

    # The choice survives a reload together with the words; the list itself is never cut.
    page.reload()
    expect(page.locator('#words')).to_have_value('\n'.join(WORDS))
    expect(page.locator('#limit')).to_have_value('20')
    # A short list is asked whole.
    page.locator('#words').fill('\n'.join(WORDS[:7]))
    page.locator('#generate').click()
    expect(status).to_contain_text('已產生 7 題')

    page.locator('#words').fill('\n'.join(WORDS))
    page.locator('#limit').select_option('10')
    page.locator('#generate').click()
    expect(questions).to_have_count(10)

    # Typed words, more than one lesson of them, are kept as a named list in this browser.
    page.on('dialog', lambda d: d.accept())
    page.locator('#lesson-words-open').click()
    form = page.locator('[data-lw-form]')
    expect(form.locator('[name=kind]')).to_have_value('list')
    form.locator('[name=listName]').fill('期中考複習')
    form.locator('[name=grade]').select_option('2')
    form.locator('[name=semester]').select_option('1')
    form.locator('[data-lw-preview]').click()
    expect(form.locator('[data-lw-row]')).to_have_count(106)
    assert form.locator('[data-lw-rows]').evaluate('e => e.clientHeight') < 400
    form.locator('[data-lw-commit]').click()
    expect(form.locator('[data-lw-status]')).to_contain_text('「期中考複習」，新增 106 個')
    page.locator('#words').fill('')
    page.reload()
    library = page.locator('#lesson-words-library')
    expect(library.locator('summary')).to_contain_text('我的詞庫（1 份）')
    library.locator('summary').click()
    expect(library.locator('[data-lw-lesson] option')).to_have_text('期中考複習（自訂詞單，106 個詞）')
    library.locator('[data-lw-use]').click()
    expect(page.locator('#words')).to_have_value('\n'.join(WORDS))
    page.locator('#limit').select_option('30')
    page.locator('#generate').click()
    expect(questions).to_have_count(30)
    expect(page.locator('#pages .sheet')).to_have_count(2)

    for width in (390, 360):
        page.set_viewport_size({'width': width, 'height': 800})
        assert page.evaluate('document.documentElement.scrollWidth <= document.documentElement.clientWidth'), width
    assert not errors, errors
    page.locator('[data-lw-delete-list]').click()
    expect(library).to_be_hidden()
    assert '期中考複習' not in page.evaluate('JSON.stringify({...localStorage})')
    print('PASS question count', CHANNEL)
    browser.close()
server.shutdown()
