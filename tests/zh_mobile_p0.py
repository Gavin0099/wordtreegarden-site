from pathlib import Path
import sys
from playwright.sync_api import sync_playwright, expect
from pypdf import PdfReader
from r11ux_curriculum_private_helper import loopback

with loopback(Path(sys.argv[1]).resolve()) as base, sync_playwright() as pw:
    browser = pw.chromium.launch(**({'channel': sys.argv[2]} if len(sys.argv) > 2 else {}))
    page = browser.new_page(viewport={'width': 390, 'height': 844})
    page.goto(base + '/tools/chinese-worksheet/')
    page.wait_for_function("() => !!document.querySelector('.zh-engine')?.contentWindow?.MOE_DATA", timeout=30000)
    page.locator('#zh-input').fill('克努勇倒教')
    page.locator('.zh-readings summary').click()
    rows = page.locator('.zh-reading-row')
    assert rows.count() == 2
    row = rows.filter(has_text='倒')
    field = row.locator('input')
    assert field.get_attribute('placeholder') == 'ㄉㄠˇ'
    buttons = row.locator('button')
    assert buttons.count() >= 2
    first, second = buttons.nth(0).bounding_box(), buttons.nth(1).bounding_box()
    assert first['height'] >= 44 and second['height'] >= 44
    assert (second['x'] - (first['x'] + first['width']) >= 8 or
            second['y'] - (first['y'] + first['height']) >= 8), (first, second)
    page.locator('#zh-generate').click()
    expect(page.locator('#zh-download')).to_be_enabled(timeout=40000)
    expect(buttons.nth(0)).to_have_attribute('aria-pressed', 'true')
    buttons.nth(1).click()
    expect(buttons.nth(0)).to_have_attribute('aria-pressed', 'false')
    expect(page.locator('#zh-download')).to_be_disabled()
    expect(field).to_have_value('ㄉㄠˋ')
    expect(buttons.nth(1)).to_have_attribute('aria-pressed', 'true')
    page.locator('#zh-generate').click()
    expect(page.locator('#zh-download')).to_be_enabled(timeout=40000)
    preview = page.frame_locator('.zh-page-frame').locator('body')
    expect(preview).to_contain_text('ㄉ', timeout=10000)
    assert 'ㄉㄠˋ' in ''.join(preview.text_content().split())
    page.reload()
    page.wait_for_function("() => !!document.querySelector('.zh-engine')?.contentWindow?.MOE_DATA", timeout=30000)
    expect(page.locator('.zh-reading-row').filter(has_text='倒').locator('input')).to_have_value('ㄉㄠˋ')
    page.locator('#zh-input').fill('克努勇')
    expect(page.locator('.zh-readings summary')).to_contain_text('本次無破音字')
    assert page.locator('.zh-reading-list input').count() == 0
    page.close()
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
