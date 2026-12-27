"""Saved photo words stay with one identity: guest, child A and child B never see each other's
words, and an expired or changed identity can neither read nor write."""
import functools
import http.server
import json
import sys
import threading

from playwright.sync_api import expect, sync_playwright

from retest_identity_gate_e2e import INIT, expire, identity

ROOT, CHANNEL = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else 'chromium'
ENTRIES = [{'word': '晴天', 'pronunciation': ['ㄑㄧㄥˊ', 'ㄊㄧㄢ'], 'blanks': [1, 2]},
           {'word': '白雲', 'pronunciation': ['ㄅㄞˊ', 'ㄩㄣˊ'], 'blanks': [2]}]
META = {'publisher': '康軒', 'year': '115', 'grade': '3', 'semester': '2', 'lesson': '2'}


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def route(route):
    path = route.request.url.split('?')[0]
    if path.endswith('/photo-capability.js'):
        route.fulfill(content_type='text/javascript', body='export const photoAvailable = true;')
    elif path.endswith('/photo/index.html'):
        route.fulfill(content_type='text/html', body='<!doctype html><meta charset="utf-8"><button>帶入</button><script>'
                      f"document.querySelector('button').onclick=()=>parent.postMessage({{type:'photo-apply',id:'x',entries:{json.dumps(ENTRIES)}}},location.origin)</script>")
    elif '127.0.0.1' in path:
        route.continue_()
    else:
        route.abort()


def fill_form(page):
    page.locator('.exam-sources [data-source=photo]').click()
    page.frame_locator('iframe[title="照片匯入詞語"]').get_by_role('button', name='帶入').click()
    page.locator('#lesson-words-open').click()
    form = page.locator('form[data-lw-form]')
    for name, value in META.items():
        field = form.locator(f'[name={name}]')
        field.select_option(value) if name in ('publisher', 'grade', 'semester') else field.fill(value)
    form.locator('[data-lw-preview]').click()
    expect(form.locator('[data-lw-row]')).to_have_count(2)
    return form


def save(page):
    fill_form(page).locator('[data-lw-commit]').click()
    expect(page.locator('#lesson-words-save [data-lw-status]')).to_contain_text('已儲存在這台瀏覽器')


def banks(page):
    return page.evaluate("""() => Object.fromEntries(Object.entries(localStorage)
      .filter(([k]) => k.endsWith('write_practice_vocabulary_v2')).map(([k, v]) => [k, JSON.parse(v).words.map(w => w.word)]))""")


def seen(page, expected):
    page.locator('.exam-sources [data-source=textbook]').click()
    library = page.locator('#lesson-words-library')
    if expected:
        expect(library).to_be_visible()
        expect(library.locator('[data-lw-word]')).to_have_count(expected)
    else:
        expect(library).to_be_hidden()
        expect(library.locator('[data-lw-word]')).to_have_count(0)


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128  # the default of 5 refuses some of a page's parallel module requests


server = Server(('127.0.0.1', 0), functools.partial(Handler, directory=ROOT))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
    browser = p.webkit.launch() if CHANNEL == 'webkit' else p.chromium.launch(channel=None if CHANNEL == 'chromium' else CHANNEL)
    context = browser.new_context(service_workers='block', viewport={'width': 390, 'height': 844})
    context.set_default_timeout(8000)
    context.add_init_script(INIT)
    context.route('**/*', route)
    page = context.new_page()
    page.on('dialog', lambda dialog: dialog.accept())
    page.goto(base + '/tools/chinese-exam/')

    identity(page, child='child-a')
    save(page)
    seen(page, 2)
    after_a = banks(page)
    assert len(after_a) == 1 and list(after_a.values()) == [['晴天', '白雲']], after_a
    assert 'child-a' in next(iter(after_a)), after_a
    print('PASS child A saves and finds the words')

    identity(page, child='child-b')
    seen(page, 0)
    assert page.locator('#words').input_value() == ''
    assert banks(page) == after_a
    print('PASS child B sees none of them')

    # A form filled in by B must not be saved for A, or for nobody.
    form = fill_form(page)
    identity(page, child='child-a')
    expect(page.locator('form[data-lw-form]')).to_be_hidden()
    assert banks(page) == after_a
    seen(page, 2)
    print('PASS switching clears an unsaved form and child A still has the words')

    identity(page, child='child-b')
    form = fill_form(page)
    # The event has not arrived yet: the write itself must notice the switch.
    page.evaluate("""() => { const s=JSON.parse(sessionStorage.getItem('edu-family-scope-v1')); s.child='child-a';
      sessionStorage.setItem('edu-family-scope-v1', JSON.stringify(s)); document.querySelector('[data-lw-commit]').click(); }""")
    page.wait_for_timeout(300)
    assert banks(page) == after_a, banks(page)
    print('PASS a switch noticed only at saving time writes nothing')

    identity(page, child='child-b')
    fill_form(page)
    expire(page)
    page.evaluate("document.querySelector('[data-lw-commit]').click()")
    page.wait_for_timeout(300)
    assert banks(page) == after_a, banks(page)
    expect(page.locator('#lesson-words-library [data-lw-word]')).to_have_count(0)
    assert '已儲存' not in page.locator('#lesson-words-save').inner_text()
    print('PASS an expired identity can neither save nor read')

    identity(page, child='child-b')
    save(page)
    both = banks(page)
    assert len(both) == 2 and all(both[key] == value for key, value in after_a.items()), both
    print('PASS both children keep separate banks')

    page.evaluate("() => { sessionStorage.clear(); dispatchEvent(new Event('edu-family-sync-changed')); }")
    page.goto(base + '/tools/chinese-exam/')
    seen(page, 0)
    print('PASS signed out, neither bank is shown')

    sheet = context.new_page()
    sheet.goto(base + '/tools/chinese-worksheet/')
    identity(sheet, child='child-a')
    sheet.locator('[data-source=textbook]').click()
    library = sheet.locator('#lesson-words-library')
    expect(library.locator('[data-lw-word]')).to_have_count(2)
    library.evaluate('e => { e.open = true; }')
    library.locator('[data-lw-use]').click()
    expect(sheet.locator('#zh-input')).to_have_value('晴天白雲')
    identity(sheet, child='child-c')
    expect(library.locator('[data-lw-word]')).to_have_count(0)
    expect(sheet.locator('#zh-input')).to_have_value('')
    print('PASS the worksheet follows the same identity')
    browser.close()
server.shutdown()
