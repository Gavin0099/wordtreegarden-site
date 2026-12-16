from pathlib import Path
import sys
from playwright.sync_api import sync_playwright, expect
from pypdf import PdfReader
from r11ux_curriculum_private_helper import loopback

with loopback(Path(sys.argv[1]).resolve()) as base, sync_playwright() as pw:
    browser = pw.chromium.launch(**({'channel': sys.argv[2]} if len(sys.argv) > 2 else {}))
    for width, height in ((375, 812), (390, 844)):
        page = browser.new_page(viewport={'width': width, 'height': height}, has_touch=True, accept_downloads=True)
        page.goto(base + '/tools/chinese-worksheet/')
        field = page.locator('#zh-input')
        field.fill('天地玄黃宇宙洪荒日月盈昃辰宿列')
        page.wait_for_function("() => typeof document.querySelector('.zh-engine')?.contentWindow?.renderSheets === 'function'", timeout=30000)
        page.evaluate('''() => { const w = document.querySelector('.zh-engine').contentWindow; const original = w.prepareWorksheetStrokes; w.prepareWorksheetStrokes = async (...args) => { await new Promise(r => setTimeout(r, 700)); return original(...args); }; window.clicks = 0; document.querySelector('#zh-generate').addEventListener('click', () => window.clicks++); }''')
        field.focus()
        page.locator('#zh-generate').tap()
        expect(page.locator('#zh-generate')).to_have_text('產生中…')
        expect(page.locator('#zh-generate')).to_have_text('產生練習紙', timeout=40000)
        assert page.evaluate('window.clicks') == 1
        expect(page.locator('#zh-download')).to_be_enabled()
        expect(page.locator('#zh-print')).to_be_enabled()
        expect(page.locator('.zh-preview')).to_be_in_viewport(timeout=10000)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        with page.expect_download(timeout=100000) as info:
            page.locator('#zh-download').tap()
        sb = page.locator('.zh-editor .zh-status').bounding_box()
        assert sb and sb['width'] <= 2 and sb['height'] <= 2, sb
        assert page.locator('.zh-editor .zh-status').get_attribute('aria-live') == 'polite'
        assert page.locator('.zh-action-status').is_visible()
        assert page.locator('.zh-has-output').count() == 1
        assert page.locator('#zh-print').evaluate('el => getComputedStyle(el).backgroundColor') == 'rgb(36, 91, 73)'
        assert page.locator('#zh-download').evaluate('el => getComputedStyle(el).backgroundColor') == 'rgb(255, 255, 255)'
        path = info.value.path()
        assert Path(path).read_bytes().startswith(b'%PDF-')
        box = PdfReader(path).pages[0].mediabox
        assert abs(float(box.width) - 595.28) < 2 and abs(float(box.height) - 841.89) < 2
        page.close()
    browser.close()
print('PASS mobile generation and A4 PDF')
