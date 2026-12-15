"""Verify umbrella branding on rendered pages and printable artifacts."""
import argparse
import io
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from pypdf import PdfReader


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def assert_pdf(data, expected_pages=1, raster=False):
    reader = PdfReader(io.BytesIO(data))
    assert len(reader.pages) == expected_pages, len(reader.pages)
    for page in reader.pages:
        assert abs(float(page.mediabox.width) - 595.28) < 2
        assert abs(float(page.mediabox.height) - 841.89) < 2
        if not raster:
            text = page.extract_text() or ''
            assert '字樹花園' in text and 'wordtreegarden.com' in text, repr(text[:200])


def save_print(page, path):
    data = page.pdf(format='A4', prefer_css_page_size=True, print_background=True)
    assert_pdf(data)
    path.write_bytes(data)


def check_site(page, base, evidence):
    page.goto(base + '/')
    app = page.locator('.home-app')
    expect(app.get_by_role('heading')).to_have_text('字樹花園 App')
    expect(app.locator('p')).to_contain_text('練習英文單字、聽音與拼字')
    expect(page.locator('.home-task-app').get_by_role('link', name='字樹花園 App 介紹')).to_have_attribute('href', '/app/')
    expect(app.get_by_role('link', name='在 App Store 下載')).to_have_attribute('href', 'https://apps.apple.com/tw/app/id6797821317')
    page.screenshot(path=str(evidence / 'home.png'), full_page=True)
    for route in ('/', '/app/', '/account/', '/reading/library/', '/zh-worksheet/index.html?local=1'):
        page.goto(base + route)
        brand = page.locator('.unified-header .unified-brand')
        expect(brand).to_contain_text('字樹花園')
        expect(brand).not_to_contain_text('字樹學習園地')
        expect(brand).to_have_attribute('aria-label', '字樹花園')
        expect(brand).to_have_attribute('href', '/')
        expect(brand.locator('img')).to_be_visible()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.goto(base + '/')
    assert '字樹花園' in page.title()
    assert '字樹花園' in page.locator('meta[name="description"]').get_attribute('content')
    page.goto(base + '/app/')
    assert 'app-share.png' in page.locator('meta[property="og:image"]').get_attribute('content')
    expect(page.locator('header')).to_have_count(1)
    expect(page.locator('header.unified-header')).to_have_count(1)
    expect(page.locator('footer')).to_have_count(1)
    expect(page.locator('footer.unified-footer')).to_have_count(1)
    for href in ('https://apps.apple.com/tw/app/id6797821317',
                 'https://gavin0099.github.io/english-vocab-trainer/',
                 'https://gavin0099.github.io/english-vocab-trainer/privacy.html',
                 'https://gavin0099.github.io/english-vocab-trainer/support.html'):
        assert page.locator(f'a[href="{href}"]').count() >= 1, href


def check_prints(page, base, evidence):
    for slug in ('dictation', 'spelling', 'flashcards'):
        page.goto(base + '/tools/english-' + slug + '/')
        page.locator('#dictation-input').fill('cat | 貓\nsun | 太陽')
        page.locator('#dictation-generate').click()
        expect(page.locator('[data-sheet]').first).to_contain_text('字樹花園')
        save_print(page, evidence / (slug + '.pdf'))
    page.goto(base + '/tools/chinese-exam/')
    page.locator('#words').fill('晴天 ㄑㄧㄥˊ ㄊㄧㄢ\n學校 ㄒㄩㄝˊ ㄒㄧㄠˋ')
    page.locator('#generate').click()
    for role in ('child', 'answers'):
        page.locator('#' + role).click()
        save_print(page, evidence / ('exam-' + role + '.pdf'))
    for role in ('student', 'parent'):
        page.goto(base + '/reading/?print=' + role)
        expect(page.locator('#print-content .print-brand')).to_contain_text('字樹花園')
        save_print(page, evidence / ('reading-' + role + '.pdf'))
    page.goto(base + '/zh-worksheet/index.html?local=1')
    page.locator('#characters').fill('山水日月')
    page.locator('#generateBtn').click()
    expect(page.locator('#sheets-container .sheet-page')).to_have_count(1, timeout=30000)
    with page.expect_download(timeout=60000) as download:
        page.locator('#worksheetPdf').click()
    pdf = download.value.path().read_bytes()
    assert_pdf(pdf, raster=True)
    (evidence / 'chinese.pdf').write_bytes(pdf)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--directory', type=Path, required=True)
    parser.add_argument('--evidence', type=Path, required=True)
    parser.add_argument('--channel', choices=('chrome', 'msedge', 'chromium'), default='chrome')
    args = parser.parse_args()
    args.evidence.mkdir(parents=True, exist_ok=True)
    handler = partial(QuietHandler, directory=str(args.directory.resolve()))
    server = ThreadingHTTPServer(('127.0.0.1', 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{server.server_port}'
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel=args.channel)
            page = browser.new_page(viewport={'width': 375, 'height': 812}, accept_downloads=True)
            check_site(page, base, args.evidence)
            page.set_viewport_size({'width': 1280, 'height': 900})
            check_prints(page, base, args.evidence)
            print('PASS: rendered branding, mobile width, A4 PDFs; Chrome', browser.version)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
