"""In-app browsers on iOS: worksheets reach the system share sheet, which offers printing."""
from pathlib import Path
import re, sys
from playwright.sync_api import sync_playwright, expect
from r11ux_curriculum_private_helper import loopback

IPHONE = ('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 '
          '(KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1')
ANDROID = ('Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 '
           '(KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36')
LINE, FB, IG = IPHONE + ' Line/15.20.0', IPHONE + ' [FBAN/FBIOS;FBAV/400.0]', IPHONE + ' Instagram 300.0'
MOCK = """
window.shares = []; window.shareError = null; window.opened = 0; window.canShareAnswer = %s;
window.open = () => { window.opened++; return null; };
Object.defineProperty(navigator, 'canShare', {configurable: true, value: window.canShareAnswer === null ? undefined : () => window.canShareAnswer});
Object.defineProperty(navigator, 'share', {configurable: true, value: data => {
  const file = data.files[0];
  window.shares.push({keys: Object.keys(data), name: file.name, type: file.type, active: navigator.userActivation.isActive});
  window.sharedFile = file;
  return window.shareError ? Promise.reject(new DOMException('mock', window.shareError)) : Promise.resolve();
}});
"""
TEXT = '天地玄黃宇宙洪荒日月盈昃辰宿列張寒來暑往秋收冬藏閏餘成歲律呂調陽'


def worksheet(browser, base, ua, can_share='true', text='日月'):
    page = browser.new_page(viewport={'width': 390, 'height': 844}, user_agent=ua)
    page.add_init_script(MOCK % can_share)
    page.goto(base + '/tools/chinese-worksheet/', wait_until='load')
    page.locator('#zh-input').fill(text)
    page.locator('#zh-generate').click()
    expect(page.locator('#zh-print')).to_be_enabled(timeout=60000)
    return page


with loopback(Path(sys.argv[1]).resolve()) as base, sync_playwright() as pw:
    browser = pw.chromium.launch(**({'channel': sys.argv[2]} if len(sys.argv) > 2 else {}))
    for ua, button, error in ((LINE, '#zh-print', None), (FB, '#zh-download', 'AbortError'), (IG, '#zh-print', 'NotAllowedError')):
        page = worksheet(browser, base, ua, text=TEXT if ua == LINE else '日月')
        guide, share, status = page.locator('[data-inapp-print-hint]'), page.locator('.zh-pdf-print-fallback'), page.locator('.zh-action-status')
        page.locator(button).click()
        expect(share).to_be_focused(timeout=60000)
        expect(share).to_be_in_viewport(ratio=1)
        assert share.bounding_box()['height'] >= 44, share.bounding_box()
        expect(guide).to_have_count(0)
        expect(status).to_contain_text('儲存到檔案' if button == '#zh-download' else '選「列印」')
        assert page.evaluate('() => [window.shares.length, window.opened]') == [0, 0]
        page.evaluate('error => { window.shareError = error; }', error)
        share.click()
        expect(status).to_contain_text('沒能開啟選單' if error == 'NotAllowedError' else '選單已關閉')
        assert page.evaluate('() => window.shares') == [{'keys': ['files'], 'name': '國字練習紙.pdf', 'type': 'application/pdf', 'active': True}]
        expect(guide).to_have_count(1 if error == 'NotAllowedError' else 0)
        expect(share).to_have_count(1)
        assert page.evaluate("() => !(window.wtgTrack?.buffer || []).some(event => event.name === 'pdf_saved')")
        if ua == LINE:
            count = int(re.search(r'/\s*(\d+)', page.locator('.zh-page-number').inner_text()).group(1))
            data = bytes(page.evaluate('async () => Array.from(new Uint8Array(await window.sharedFile.arrayBuffer()))'))
            assert count >= 3 and data.startswith(b'%PDF-') and len(re.findall(rb'/Type\s*/Page\b', data)) == count
            # A second tap can share again; new content must not leave the old file on offer.
            share.click()
            page.wait_for_function('() => window.shares.length === 2')
            page.locator('#zh-input').fill('山水')
            expect(share).to_have_count(0)
        page.close()

    # Without file sharing, and on Android whatever it reports, the switch-browser guide stays.
    for ua, can_share in ((LINE, 'false'), (FB, 'null'), (ANDROID + ' [FB_IAB/FB4A;FBAV/400.0]', 'true'), (ANDROID + ' Line/15.20.0', 'true')):
        page = worksheet(browser, base, ua, can_share)
        page.locator('#zh-print').click()
        expect(page.locator('[data-inapp-print-hint]')).to_have_count(1)
        expect(page.locator('.zh-pdf-print-fallback')).to_have_count(0)
        page.close()

    page = browser.new_page(user_agent=FB)
    page.add_init_script(MOCK % 'true')
    page.goto(base + '/tools/chinese-exam/', wait_until='load')
    page.locator('#exam-example').click()
    page.locator('#generate').click()
    page.locator('#print').click()
    expect(page.locator('[data-inapp-print-hint]')).to_have_count(1)
    page.close()

    page = worksheet(browser, base, IPHONE)
    page.locator('#zh-print').click()
    page.wait_for_function('() => window.opened > 0')
    expect(page.locator('a.zh-pdf-print-fallback')).to_be_visible(timeout=60000)
    assert page.evaluate('() => window.shares.length') == 0
    page.close()
    browser.close()
print('PASS in-app worksheet share sheet, cancel, failure guide, unsupported browsers, exam and Safari unchanged')
