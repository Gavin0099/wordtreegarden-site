from pathlib import Path
import re, sys
from playwright.sync_api import sync_playwright, expect
from r11ux_curriculum_private_helper import loopback


IPHONE_UA = ('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 '
             '(KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1')
ANDROID_UA = ('Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 '
              '(KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36')


def verify(data, count):
    assert data.startswith(b'%PDF-')
    assert len(re.findall(rb'/Type\s*/Page\b', data)) == count
    boxes = re.findall(rb'/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]', data)
    assert len(boxes) == count, boxes
    assert all(abs(float(w)-595.28)<2 and abs(float(h)-841.89)<2 for w, h in boxes)

with loopback(Path(sys.argv[1]).resolve()) as base, sync_playwright() as pw:
    browser = pw.chromium.launch(**({'channel': sys.argv[2]} if len(sys.argv) > 2 else {}))
    for mobile in (False, True):
        page = browser.new_page(user_agent=IPHONE_UA if mobile else None, accept_downloads=True)
        page.goto(base + '/tools/chinese-worksheet/')
        page.wait_for_function("() => typeof document.querySelector('.zh-engine')?.contentWindow?.renderSheets === 'function'", timeout=30000)
        page.locator('#zh-input').fill('天地玄黃宇宙洪荒日月盈昃辰宿列張寒來暑往秋收冬藏閏餘成歲律呂調陽')
        page.locator('#zh-generate').click()
        expect(page.locator('#zh-download')).to_be_enabled(timeout=60000)
        count = int(re.search(r'/\s*(\d+)', page.locator('.zh-page-number').inner_text()).group(1))
        assert count >= 3
        if not mobile:
            with page.expect_download(timeout=100000) as download:
                page.locator('#zh-download').click()
            verify(Path(download.value.path()).read_bytes(), count)
            page.evaluate("""() => { window.printCalls = 0; const w = document.querySelector('.zh-engine').contentWindow; w.print = () => { window.printCalls++; w.dispatchEvent(new Event('afterprint')); }; }""")
            page.locator('#zh-print').click()
            expect(page.locator('.zh-action-status')).to_contain_text('\u5217\u5370\u756b\u9762\u5df2\u95dc\u9589')
            assert page.evaluate('window.printCalls') == 1
            page.emulate_media(media='print')
            assert page.locator('.zh-editor').evaluate("e => getComputedStyle(e).display") == 'none'
            assert page.locator('.zh-actions').evaluate("e => getComputedStyle(e).display") == 'none'
            for selector in ('header', 'nav', '.unified-footer'):
                for element in page.locator(selector).all():
                    assert element.evaluate('e => getComputedStyle(e).display') == 'none', selector
            page.emulate_media(media='screen')
        else:
            page.evaluate("""() => { window.printCalls = 0; const w = document.querySelector('.zh-engine').contentWindow; w.print = () => window.printCalls++; window.open = () => ({ document: { body: {} }, closed: false, location: { replace: url => window.openedPdf = url } }); }""")
            page.locator('#zh-print').click()
            page.wait_for_function('() => !!window.openedPdf', timeout=100000)
            assert page.evaluate('window.printCalls') == 0
            url = page.evaluate('window.openedPdf')
            assert url.startswith('blob:')
            data = page.evaluate("async url => Array.from(new Uint8Array(await (await fetch(url)).arrayBuffer()))", url)
            verify(bytes(data), count)
            expect(page.locator('.zh-pdf-print-fallback')).to_have_count(0)
            expect(page.locator('.zh-action-status')).to_contain_text('已開啟完整')
            page.evaluate("""() => { window.open = () => null; const w = document.querySelector('.zh-engine').contentWindow; w.print = () => window.printCalls = (window.printCalls || 0) + 1; }""")
            page.locator('#zh-print').click()
            link = page.locator('.zh-pdf-print-fallback')
            expect(link).to_be_visible(timeout=100000)
            assert page.evaluate('window.printCalls || 0') == 0
            expect(page.locator('.zh-action-status')).to_contain_text('開啟完整 PDF 列印')
            fallback_url = link.get_attribute('href')
            assert fallback_url.startswith('blob:') and fallback_url != url
            data = page.evaluate("async url => Array.from(new Uint8Array(await (await fetch(url)).arrayBuffer()))", fallback_url)
            verify(bytes(data), count)
        page.close()

    for app, user_agent in (
        ('LINE', IPHONE_UA + ' Line/15.20.0'),
        ('LINE', ANDROID_UA + ' Line/15.20.0'),
        ('Facebook', IPHONE_UA + ' [FBAN/FBIOS;FBAV/400.0]'),
        ('Facebook', ANDROID_UA + ' [FB_IAB/FB4A;FBAV/400.0]'),
        ('Instagram', IPHONE_UA + ' Instagram 300.0'),
    ):
        line = browser.new_page(viewport={'width': 390, 'height': 844}, user_agent=user_agent)
        # No file sharing here: the guide stays the fallback. zh_inapp_share.py covers sharing.
        line.add_init_script("Object.defineProperty(navigator, 'canShare', {value: undefined});")
        line.add_init_script("""Object.defineProperty(navigator, 'clipboard', {
        value: {writeText: async () => { throw new Error('Mock unavailable clipboard'); }}
    });""")
        for route, buttons in (
            ('/tools/chinese-worksheet/', ('#zh-download', '#zh-print')),
            ('/tools/chinese-exam/', ('#print',)),
        ):
            line.goto(base + route + '?test=local-draft#main')
            if len(buttons) == 2:
                line.locator('#zh-input').fill('日月')
                line.locator('#zh-generate').click()
            else:
                line.locator('#exam-example').click()
                line.locator('#generate').click()
            guide = line.locator('[data-inapp-print-hint]')
            expect(guide).to_have_count(0)
            for selector in buttons:
                button = line.locator(selector)
                expect(button).to_be_enabled(timeout=60000)
                button.evaluate("node => node.addEventListener('click', () => { window.outputHandlerRan = true; })")
                button.click()
                expect(guide).to_have_count(1)
                expect(guide).to_be_focused()
                if app == 'LINE':
                    expect(guide.get_by_role('link')).to_have_attribute('href', base + route + '?openExternalBrowser=1')
                else:
                    # These apps offer no link that leaves them, so only the menu steps and copying apply.
                    expect(guide.get_by_role('link')).to_have_count(0)
                    expect(guide).to_contain_text(app + ' 內建瀏覽器不能列印或儲存 PDF')
                assert not line.evaluate('window.outputHandlerRan')
            guide.get_by_role('button', name='複製網址').click()
            expect(guide.get_by_role('textbox')).to_be_visible()
            expect(guide.get_by_role('textbox')).to_have_value(base + route)
            line.emulate_media(media='print')
            expect(guide).to_be_hidden()
            line.emulate_media(media='screen')
            guide.get_by_role('button', name='關閉').click()
            expect(guide).to_have_count(0)
            expect(line.locator(buttons[-1])).to_be_focused()
        for query, expected in (
            ('?utm_content=post&utm_campaign=share&utm_medium=social&utm_source=facebook&other=secret#handoff',
             '?utm_source=facebook&utm_medium=social&utm_campaign=share&utm_content=post'),
            ('?utm_source=facebook&utm_medium=INVALID&utm_campaign=share&utm_content=post#handoff', ''),
            ('?utm_source=facebook&utm_source=line&utm_campaign=share', ''),
        ):
            route = '/tools/chinese-exam/'
            line.goto(base + route + query)
            line.locator('#exam-example').click()
            line.locator('#generate').click()
            line.locator('#print').click()
            guide = line.locator('[data-inapp-print-hint]')
            if app == 'LINE':
                expect(guide.get_by_role('link')).to_have_attribute('href', base + route + '?openExternalBrowser=1' + ('&' + expected[1:] if expected else ''))
            guide.get_by_role('button', name='複製網址').click()
            expect(guide.get_by_role('textbox')).to_have_value(base + route + expected)
        line.close()

    chrome = browser.new_page(user_agent=IPHONE_UA.replace('Version/17.5', 'CriOS/131.0.0.0'))
    chrome.add_init_script('window.print = () => { window.printRequested = true; };')
    chrome.goto(base + '/tools/chinese-exam/')
    chrome.locator('#exam-example').click()
    chrome.locator('#generate').click()
    chrome.locator('#print').click()
    assert chrome.evaluate('window.printRequested')
    expect(chrome.locator('[data-inapp-print-hint]')).to_have_count(0)
    chrome.close()
    browser.close()
print('PASS multi-page PDF, mobile fallback and LINE, Facebook and Instagram browser guides')
