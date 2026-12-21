"""Browser checks for combined reading library filters."""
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
try:
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel=sys.argv[2], headless=True)
        page = browser.new_page()
        page.goto(f'http://127.0.0.1:{server.server_port}/reading/library/')
        topic = page.locator('#library-topic')
        assert topic.locator('option').all_text_contents() == [
            '全部主題', '動物與自然', '科學與太空', '校園生活', '品格與人際', '台灣文化',
            '環境與永續', '恐龍與歷史', '冒險與推理', '生活知識']
        legal_topics = set(topic.locator('option').all_text_contents()[1:])
        cards = page.locator('.lesson-card')
        assert cards.count() >= 21
        for card in cards.all():
            assert card.get_attribute('data-topic') in legal_topics, card.get_attribute('data-slug')
        topic.select_option(label='校園生活')
        expect(page.locator('[data-slug="bookshelf"]')).to_be_visible()
        expect(page.locator('[data-slug="rainy-game"]')).to_be_visible()
        expect(page.locator('[data-slug="shadow"]')).to_be_hidden()
        topic.select_option(label='科學與太空')
        expect(page.locator('[data-slug="shadow"]')).to_be_visible()
        expect(page.locator('[data-slug="bookshelf"]')).to_be_hidden()
        topic.select_option(label='動物與自然')
        expect(page.locator('[data-slug="ants-on-the-path"]')).to_be_visible()
        page.locator('[data-band="low"]').click()
        page.locator('[data-genre-filter="科學"]').click()
        page.locator('#library-query').fill('螞蟻')
        expect(page.locator('.lesson-card:visible')).to_have_count(1)
        expect(page.locator('[data-slug="ants-on-the-path"]')).to_be_visible()
        page.locator('[data-band="high"]').click()
        expect(page.locator('.library-empty')).to_be_visible()
        page.locator('#library-reset').click()
        expect(topic).to_have_value('')
        expect(page.locator('#library-query')).to_have_value('')
        expect(page.locator('#library-query')).to_be_focused()
        expect(page.locator('.lesson-card:visible')).to_have_count(9)
        expect(page.locator('[data-band=""]')).to_have_attribute('aria-pressed', 'true')
        expect(page.locator('[data-genre-filter=""]')).to_have_attribute('aria-pressed', 'true')
        page.locator('#library-more').click()
        expect(page.locator('.lesson-card:visible')).to_have_count(18)
        for width in (360, 375, 390, 1440):
            page.set_viewport_size({'width': width, 'height': 900})
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), width
            heights = page.locator('.library button:visible').evaluate_all(
                '(buttons) => buttons.map(button => button.getBoundingClientRect().height)')
            assert all(height >= 44 for height in heights), (width, heights)
            topic.select_option(label='台灣文化')
            page.locator('#library-query').fill('zzzz-no-such-lesson')
            expect(page.locator('.library-empty')).to_be_visible()
            assert page.locator('#library-reset').bounding_box()['height'] >= 44
            page.locator('#library-reset').click()
        browser.close()
    print('READ-TW07 library filters passed')
finally:
    server.shutdown()
