import sys, threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass

server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(Path(sys.argv[1]).resolve())))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
    browser = p.chromium.launch(channel=sys.argv[2])
    page = browser.new_page()
    errors, external = [], []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('request', lambda req: external.append(req.url) if not req.url.startswith(base + '/') else None)
    for route in ('english-flashcards', 'english-dictation', 'english-spelling'):
        for width in (360, 375, 390, 768, 1440):
            page.set_viewport_size({'width': width, 'height': 900})
            page.goto(f'{base}/tools/{route}/', wait_until='networkidle')
            page.locator('#dictation-generate').click()
            assert '範例' in page.locator('#dictation-status').inner_text()
            if route == 'english-flashcards':
                expect(page.locator('.cards-empty')).to_be_visible()
                page.locator('#dictation-input').fill('123!!!')
                page.locator('#dictation-generate').click()
                expect(page.locator('#dictation-status')).to_contain_text('第 1 行')
                expect(page.locator('.word-card')).to_have_count(0)
                page.locator('#dictation-input').fill("ice cream | 冰淇淋\nWhat’s your name?")
                page.locator('#dictation-generate').click()
                expect(page.locator('.word-card')).to_have_count(2)
                expect(page.locator('.word-card').last.locator('span')).to_have_count(0)
                expect(page.locator('.cards-empty')).to_be_hidden()
            page.locator('#dictation-input').fill('cat | 貓 | 貓')
            page.locator('#dictation-generate').click()
            assert '第 1 行' in page.locator('#dictation-status').inner_text()
            page.locator('#dictation-input').fill('')
            page.locator('#english-example').click()
            assert 'cat' in page.locator('#dictation-input').input_value()
            page.locator('#dictation-generate').click()
            assert page.locator('[data-dictation-preview] article').count() > 0
            assert page.locator('.english-app-card').is_visible()
            page.emulate_media(media='print')
            assert not page.locator('.english-app-card').is_visible()
            page.emulate_media(media='screen')
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            assert page.locator('#english-example').bounding_box()['height'] >= 44
            assert page.locator('#english-pack').bounding_box()['height'] >= 44
            page.once('dialog', lambda dialog: dialog.dismiss())
            old = page.locator('#dictation-input').input_value()
            page.locator('#english-pack').select_option('school')
            expect(page.locator('#english-pack')).to_have_value('')
            assert page.locator('#dictation-input').input_value() == old
            page.locator('#dictation-input').fill('')
            page.locator('#english-pack').select_option('school')
            expect(page.locator('#dictation-input')).not_to_have_value('')
            gen = page.locator('#dictation-generate')
            gen.evaluate("el => el.scrollIntoView({block: 'center', behavior: 'instant'})")
            gen.click()
            expect(page.locator('[data-dictation-preview] article').first).to_be_visible()
    assert not errors, errors
    assert not external, external
    browser.close()
server.shutdown()
print('Wave D English UI checks passed')
