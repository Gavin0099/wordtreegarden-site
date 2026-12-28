"""The lesson picker script fails to load once: the parent can get it back and keeps the typed words."""
import functools
import http.server
import sys
import threading

from playwright.sync_api import expect, sync_playwright

HUB, BROWSER = sys.argv[1], sys.argv[2]
FAILED = '選課功能沒有載入'


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128  # the default of 5 refuses scripts on a busy machine


class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'  # reuse connections, or a busy machine runs out of ports

    def log_message(self, *args):
        pass


server = Server(('127.0.0.1', 0), functools.partial(Handler, directory=HUB))
threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{server.server_port}'


def visit(browser, script, always=False):
    page = browser.new_context(service_workers='block', viewport={'width': 390, 'height': 844}).new_page()
    failures = []

    def route(request):
        url = request.request.url
        if not url.startswith(BASE):
            return request.abort()
        if script and url.split('?')[0] == BASE + script and (always or not failures):
            failures.append(url)
            return request.abort('connectionrefused')
        request.continue_()

    page.route('**/*', route)
    # A file the server lost, not one this test refused: name it, or a failure below looks like a product fault.
    page.on('requestfailed', lambda r: r.url.startswith(BASE) and not (script and script in r.url)
            and 'ABORTED' not in (r.failure or '') and print('LOST', r.failure, r.url[len(BASE):], flush=True))
    page.goto(BASE + '/tools/chinese-worksheet/?source=textbook')
    return page, failures


with sync_playwright() as p:
    browser = p.webkit.launch() if BROWSER == 'webkit' else p.chromium.launch(**({} if BROWSER == 'chromium' else {'channel': BROWSER}))
    # Nothing fails: no reload button and no message.
    page, _ = visit(browser, None)
    expect(page.locator('.zh-picker [data-field="publisher"]')).to_have_count(1)
    expect(page.get_by_role('button', name='重新整理頁面')).to_have_count(0)
    assert FAILED not in page.locator('main').inner_text()

    for script in ('/lesson-picker.js', '/zh-worksheet/learningData.js'):
        page, failures = visit(browser, script)
        reload = page.get_by_role('button', name='重新整理頁面')
        expect(reload).to_be_visible()
        expect(page.locator('main')).to_contain_text(FAILED)
        assert failures and page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.locator('#zh-input').fill('山水')
        with page.expect_navigation():
            reload.click()
        expect(page.locator('.zh-picker [data-field="publisher"]')).to_have_count(1)
        expect(page.locator('main')).not_to_contain_text(FAILED)
        expect(page.locator('#zh-input')).to_have_value('山水')

    # Choosing the source again: new Chrome (158) asks for the script again, Safari and older Chromium
    # (148) do not. Either the picker is there and the note is gone, or the way out is still offered.
    page, _ = visit(browser, '/lesson-picker.js')
    note, picker = page.get_by_text(FAILED), page.locator('.zh-picker [data-field="publisher"]')
    expect(note).to_be_visible()
    page.locator('[data-source="textbook"]').click()
    page.wait_for_timeout(1500)
    if picker.count():
        expect(note).to_have_count(0)
        expect(page.get_by_role('button', name='重新整理頁面')).to_have_count(0)
    else:
        assert BROWSER != 'chrome', 'new Chrome loads the picker again'
        expect(note).to_be_visible()
        with page.expect_navigation():  # the old page shows the same button until it is gone
            page.get_by_role('button', name='重新整理頁面').click()
        expect(picker).to_have_count(1)
        expect(note).to_have_count(0)

    # Still offline: the message comes back and typing by hand keeps working.
    page, _ = visit(browser, '/lesson-picker.js', always=True)
    with page.expect_navigation():  # the old page shows the same button until it is gone
        page.get_by_role('button', name='重新整理頁面').click()
    expect(page.get_by_role('button', name='重新整理頁面')).to_be_visible()
    page.locator('#zh-input').fill('花')
    page.locator('#zh-generate').click()
    expect(page.locator('#zh-print')).to_be_enabled(timeout=60000)

    # Another source is open: the failure must not show up there.
    page, _ = visit(browser, '/lesson-picker.js')
    expect(page.locator('main')).to_contain_text(FAILED)
    page.locator('[data-source="custom"]').click()
    expect(page.get_by_text(FAILED)).to_be_hidden()
    expect(page.get_by_role('button', name='重新整理頁面')).to_have_count(0)
    browser.close()
print('PASS worksheet picker reload', BROWSER)
