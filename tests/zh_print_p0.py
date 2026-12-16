from pathlib import Path
import re, sys
from playwright.sync_api import sync_playwright, expect
from r11ux_curriculum_private_helper import loopback


def verify(data, count):
    assert data.startswith(b'%PDF-')
    assert len(re.findall(rb'/Type\s*/Page\b', data)) == count
    boxes = re.findall(rb'/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]', data)
    assert len(boxes) == count, boxes
    assert all(abs(float(w)-595.28)<2 and abs(float(h)-841.89)<2 for w, h in boxes)

with loopback(Path(sys.argv[1]).resolve()) as base, sync_playwright() as pw:
    browser = pw.chromium.launch(**({'channel': sys.argv[2]} if len(sys.argv) > 2 else {}))
    for mobile in (False, True):
        page = browser.new_page(user_agent=('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1' if mobile else None), accept_downloads=True)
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
    browser.close()
print('PASS multi-page PDF and mobile fallback')
