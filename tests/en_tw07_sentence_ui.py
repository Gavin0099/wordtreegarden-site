import sys
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import expect, sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(Path(sys.argv[1]).resolve())))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(channel=sys.argv[2])
        page = browser.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('dialog', lambda dialog: dialog.accept())
        for route in ('english-dictation', 'english-flashcards', 'english-spelling'):
            for width in (360, 390, 1440):
                page.set_viewport_size({'width': width, 'height': 900})
                page.goto(f'{base}/tools/{route}/', wait_until='networkidle')
                if width == 1440:
                    first_pack = page.locator('#english-pack option').nth(1).get_attribute('value')
                    page.locator('#english-pack').select_option(first_pack)
                    word_input = page.locator('#dictation-input').input_value()
                    page.locator('#english-material-type').select_option('sentences')
                    page.locator('#sentence-apply').click()
                    assert page.locator('#english-pack').input_value() == ''
                    page.locator('[data-save]').click()
                    expect(page.locator('#week-panel')).to_contain_text('已保留')
                    page.locator('#english-material-type').select_option('words')
                    page.locator('#english-pack').select_option(first_pack)
                    assert page.locator('#dictation-input').input_value() == word_input
                page.locator('#english-material-type').select_option('sentences')
                assert page.locator('#sentence-topic option').count() == 13
                page.locator('#sentence-topic').select_option(label='食物與水果')
                page.locator('#sentence-grade').select_option(label='低年級')
                page.locator('#sentence-apply').click()
                assert ' | ' in page.locator('#dictation-input').input_value()
                expect(page.locator('[data-dictation-preview] article').first).to_be_visible()
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                page.emulate_media(media='print')
                assert page.pdf(format='A4').startswith(b'%PDF')
                page.emulate_media(media='screen')
        assert not errors, errors
        browser.close()
finally:
    server.shutdown()
print('EN-TW07 sentence UI checks passed')
