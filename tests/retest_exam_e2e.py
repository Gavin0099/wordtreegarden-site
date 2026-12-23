import sys, threading, re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright, expect


def install_synthetic_family(context):
    context.route('**/account/family-bootstrap.js', lambda route: route.fulfill(content_type='text/javascript', body=''))
    context.add_init_script("""(() => {
      if (location.origin === 'null') return;
      const selection = () => { try { return JSON.parse(sessionStorage.getItem('edu-family-scope-v1')); } catch { return null; } };
      const bridge = window.EduFamilyLearning = {selection, active:() => !!selection(),
        store:{subjects:() => ({zh:null, en:null}), curriculumPreference:() => { if (!selection() || sessionStorage.getItem('test-verified') !== 'yes') throw Error('unverified'); return null; }, saveCurriculumPreference:async()=>{}}};
      window.EduFamilySync = {getState:() => ({authenticated: sessionStorage.getItem('test-verified') === 'yes', enabled:!!selection(), activeChild:selection()?.child})};
      bridge.ready = import('/lesson-transfer.js').then(({readToolScope}) => { bridge.readToolScope = readToolScope; });
    })()""")


SET_SYNTHETIC_CHILD = """child => {
  if (child) {
    sessionStorage.setItem('test-verified', 'yes');
    sessionStorage.setItem('edu-family-scope-v1', JSON.stringify({owner:'owner',session:'session',family:'family',child,expires:Date.now()/1000+3600}));
  } else {
    sessionStorage.removeItem('test-verified');
    sessionStorage.removeItem('edu-family-scope-v1');
  }
  window.dispatchEvent(new Event('edu-family-sync-changed'));
}"""


def main():
    root = Path(sys.argv[1]).resolve()
    channel = sys.argv[2] if len(sys.argv) > 2 else 'chromium'
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(root)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{server.server_port}'
    errors = []
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel=channel)
            # 1. Word mode retest + context mode retest + cross-lesson bank + mastery + print hide + mobile layout
            ctx = browser.new_context(service_workers='block', viewport={'width': 375, 'height': 812}, locale='zh-TW')
            page = ctx.new_page()
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto(base + '/tools/chinese-exam/')
            page.locator('.exam-sources [data-source="custom"]').click()
            page.locator('#words').fill('晴天 ㄑㄧㄥˊ ㄊㄧㄢ\n學校 ㄒㄩㄝˊ ㄒㄧㄠˋ\n花園 ㄏㄨㄚ ㄩㄢˊ')
            page.locator('#generate').click()
            expect(page.locator('#print')).to_be_enabled()
            expect(page.locator('#retest-panel')).to_be_visible()
            # Mobile overflow & 44px touch target check
            page.locator('#answers').click()
            assert page.locator('#retest-details').evaluate('el => el.open') is True
            boxes = page.locator('#retest-panel .retest-item input[type="checkbox"]')
            expect(boxes).to_have_count(3)
            item_box = page.locator('#retest-panel .retest-item').first.bounding_box()
            assert item_box['height'] >= 44, item_box
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')

            # Check 2 wrong items, change type to zhuyin, one-click generate retest exam
            boxes.nth(0).check()
            boxes.nth(2).check()
            page.locator('#retest-type').select_option('zhuyin')
            page.locator('#retest-generate').click()
            expect(page.locator('#print')).to_be_enabled()
            expect(page.locator('#type')).to_have_value('zhuyin')
            expect(page.locator('#words')).to_have_value('晴天 ㄑㄧㄥˊ ㄊㄧㄢ\n花園 ㄏㄨㄚ ㄩㄢˊ')
            expect(page.locator('#status')).to_contain_text('已為 2 題錯題產生複習卷')
            # Child sheet is shown first, so grading controls stay collapsed until the parent opens answers.
            assert page.locator('#retest-details').evaluate('el => el.open') is False
            page.locator('#answers').click()
            expect(page.locator('#retest-mark-mastered')).to_be_visible()

            # Print media isolation check
            page.emulate_media(media='print')
            assert page.locator('#retest-panel').evaluate('el => getComputedStyle(el).display') == 'none'
            page.emulate_media(media='screen')

            # Mark 1 item mastered (leave item 0 unchecked, check item 1 as still wrong)
            retest_boxes = page.locator('#retest-panel .retest-item input[type="checkbox"]')
            expect(retest_boxes).to_have_count(2)
            retest_boxes.nth(1).check()
            page.locator('#retest-mark-mastered').click()
            expect(page.locator('#status')).to_contain_text('已將 1 題標記為已熟練')

            # 2. Context mode -> generate -> check 1 wrong item -> one-click retest
            page.locator('[data-exam-mode="context"]').click()
            page.locator('#ctx-title').fill('操場上')
            page.locator('#ctx-article').fill('操場上有陽光。')
            page.locator('#ctx-targets-input').fill('陽光')
            page.locator('#ctx-generate').click()
            expect(page.locator('#print')).to_be_enabled()
            page.locator('#answers').click()
            ctx_boxes = page.locator('#retest-panel .retest-item input[type="checkbox"]')
            assert ctx_boxes.count() >= 1
            ctx_boxes.first.check()
            page.locator('#retest-generate').click()
            expect(page.locator('#word-exam-panel')).to_be_visible()
            expect(page.locator('#print')).to_be_enabled()
            expect(page.locator('#status')).to_contain_text('已為 1 題錯題產生複習卷')

            # 3. Review source shows cross-lesson bank (花園 + 陽光), print hide, single mastery removal
            page.locator('.exam-sources [data-source="review"]').click()
            expect(page.locator('#retest-bank-panel')).to_be_visible()
            expect(page.locator('#retest-bank-panel')).to_contain_text('花園')
            page.emulate_media(media='print')
            assert page.locator('#retest-bank-panel').evaluate('el => getComputedStyle(el).display') == 'none'
            page.emulate_media(media='screen')
            page.locator('#retest-bank-panel [data-retest-master]').first.click()
            expect(page.locator('#status')).to_contain_text('標記熟練')
            ctx.close()

            # 4. Multi-child / logout / expiry isolation with a verified family scope record
            iso = browser.new_context(service_workers='block', viewport={'width': 1280, 'height': 900}, locale='zh-TW')
            install_synthetic_family(iso)
            ip = iso.new_page()
            ip.on('pageerror', lambda e: errors.append(str(e)))
            ip.goto(base + '/tools/chinese-exam/')
            set_child = SET_SYNTHETIC_CHILD
            ip.evaluate(set_child, 'child-a')
            ip.locator('.exam-sources [data-source="custom"]').click()
            ip.locator('#words').fill('太陽 ㄊㄞˋ ㄧㄤˊ')
            ip.locator('#generate').click()
            ip.locator('#answers').click()
            ip.locator('#retest-panel .retest-item input[type="checkbox"]').first.check()
            ip.locator('#retest-save-only').click()
            expect(ip.locator('#status')).to_contain_text('加入錯題本')
            ip.locator('.exam-sources [data-source="review"]').click()
            expect(ip.locator('#retest-bank-panel')).to_contain_text('太陽')
            # Switch to child-b: panels are cleared and child-b sees no bank of child-a.
            ip.evaluate(set_child, 'child-b')
            expect(ip.locator('#retest-bank-panel')).to_be_hidden()
            expect(ip.locator('#retest-panel')).to_be_hidden()
            ip.locator('.exam-sources [data-source="custom"]').click()
            ip.locator('.exam-sources [data-source="review"]').click()
            expect(ip.locator('#status')).to_contain_text('沒有勾選')
            expect(ip.locator('#retest-bank-panel')).to_be_hidden()
            # Back to child-a, then let the identity expire while idle: actions are refused and panels close.
            ip.evaluate(set_child, 'child-a')
            ip.locator('.exam-sources [data-source="custom"]').click()
            ip.locator('.exam-sources [data-source="review"]').click()
            expect(ip.locator('#retest-bank-panel')).to_contain_text('太陽')
            ip.evaluate("""() => { const x = JSON.parse(sessionStorage.getItem('edu-family-scope-v1')); x.expires = Date.now()/1000 - 1; sessionStorage.setItem('edu-family-scope-v1', JSON.stringify(x)); }""")
            ip.locator('#retest-bank-generate').click()
            expect(ip.locator('#retest-bank-panel')).to_be_hidden()
            expect(ip.locator('#words')).not_to_contain_text('太陽')
            assert ip.locator('#print').is_disabled()
            # Logout: guest never sees the child's bank.
            ip.evaluate("sessionStorage.removeItem('edu-family-scope-v1'); sessionStorage.removeItem('test-verified'); window.dispatchEvent(new Event('edu-family-sync-changed'));")
            ip.locator('.exam-sources [data-source="custom"]').click()
            ip.locator('.exam-sources [data-source="review"]').click()
            expect(ip.locator('#retest-bank-panel')).to_be_hidden()
            expect(ip.locator('#status')).to_contain_text('沒有勾選')
            iso.close()
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
    assert not errors, errors
    print('PASS HUB-R12B retest checklist, one-click retest, cross-lesson bank, mastery, print hide, mobile and child isolation')


if __name__ == '__main__':
    main()
