"""Check the generated App page's shell, links, and mobile layout."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import sys

from playwright.sync_api import sync_playwright

root = Path(sys.argv[1]).resolve()
channel = sys.argv[2]
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(root)))
thread = Thread(target=server.serve_forever, daemon=True)
thread.start()
try:
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel=channel, headless=True)
        page = browser.new_page(viewport={'width': 390, 'height': 844}, service_workers='block')
        page.goto(f'http://127.0.0.1:{server.server_port}/app/', wait_until='load')
        assert page.locator('header').count() == 1
        assert page.locator('header.unified-header').count() == 1
        assert page.locator('footer').count() == 1
        assert page.locator('footer.unified-footer').count() == 1
        assert page.locator('.mobile-tabbar').count() == 1
        assert 'testflight' not in page.content().lower()
        for href in ('https://apps.apple.com/tw/app/id6797821317',
                     'https://gavin0099.github.io/english-vocab-trainer/',
                     'https://gavin0099.github.io/english-vocab-trainer/privacy.html',
                     'https://gavin0099.github.io/english-vocab-trainer/support.html'):
            assert page.locator(f'a[href="{href}"]').count() >= 1, href
        assert page.locator('link[rel=canonical]').get_attribute('href') == 'https://wordtreegarden.com/app/'
        assert page.evaluate('document.documentElement.scrollWidth <= document.documentElement.clientWidth')
        browser.close()
finally:
    server.shutdown()
    server.server_close()
print('FUNNEL-04 App page passed')
