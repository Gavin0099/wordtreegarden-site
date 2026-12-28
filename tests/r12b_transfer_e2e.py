import sys
import re
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from retest_identity_gate_e2e import INIT, identity


def worksheet(page):
    page.goto(page.url.split('/tools/')[0] + '/tools/chinese-worksheet/')
    page.locator('#zh-input').fill('山')
    expect(page.locator('.zh-to-exam')).to_be_enabled()


def t1_worksheet_to_exam_identity_change_refused(page):
    identity(page)
    worksheet(page)
    identity(page, child='child-b')
    assert page.locator('#zh-input').input_value() == ''
    assert page.locator('.zh-to-exam').is_disabled()
    assert page.evaluate("sessionStorage.getItem('edu-zh-exam-transfer')") is None


def t2_worksheet_to_exam_same_identity_ok(page):
    identity(page)
    worksheet(page)
    page.locator('.zh-to-exam').click()
    expect(page.locator('#words')).to_have_value(re.compile('山'))
    assert '山' in page.locator('#words').input_value()
    assert page.evaluate("sessionStorage.getItem('edu-zh-exam-transfer')") is None


def t3_lesson_transfer_identity_key_mismatch_refused(page):
    identity(page)
    page.evaluate("""() => { const s=JSON.parse(sessionStorage.getItem('edu-family-scope-v1'));
      sessionStorage.setItem('edu-lesson-tool-transfer-v1', JSON.stringify({version:2, transferId:'test', target:'exam',
        scope:JSON.stringify([s.owner,s.session,s.family,s.child]), identityKey:'child:other', createdAt:Date.now(),
        selection:{publisher:'test', academicYear:115, grade:1, semester:1, catalogId:'test', editionId:'test',
          sourceType:'textbook', contentKind:'writing', lessons:[{number:1,title:'test'}], extensions:[], text:'山'}})); }""")
    page.reload()
    # Empty before the page decides as well: look at the words only once it has taken the transfer.
    page.wait_for_function("() => sessionStorage.getItem('edu-lesson-tool-transfer-v1') === null")
    page.wait_for_timeout(300)
    expect(page.locator('#words')).to_have_value('')


def t4_photo_result_does_not_overwrite_edit(page):
    identity(page)
    page.route('**/photo/index.html', lambda route: route.fulfill(content_type='text/html', body="""<script>
      onmessage = e => { if (e.data === 'go') parent.postMessage({type:'photo-apply', id:'test', entries:[{word:'山',pronunciation:['ㄕㄢ'],blanks:[1]}]}, location.origin); };
      </script>"""))
    page.locator('[data-source="photo"]').click()
    frame = page.locator('#exam-photo iframe')
    expect(frame).to_be_visible()
    page.locator('#words').fill('自己的內容')
    frame.evaluate("el => el.contentWindow.postMessage('go', location.origin)")
    button = page.get_by_role('button', name='改用辨識結果')
    expect(button).to_be_visible()
    assert page.locator('#words').input_value() == '自己的內容'
    assert page.evaluate("sessionStorage.getItem('edu-zh-exam-transfer')") is None
    button.click()
    assert '山' in page.locator('#words').input_value()


def t5_photo_confirmation_rechecks_identity(page):
    identity(page)
    page.route('**/photo/index.html', lambda route: route.fulfill(content_type='text/html', body="""<script>
      onmessage = e => { if (e.data === 'go') parent.postMessage({type:'photo-apply', id:'test', entries:[{word:'辨識詞',pronunciation:['ㄅㄧㄢˋ'],blanks:[1]}]}, location.origin); };
      </script>"""))
    page.locator('[data-source="photo"]').click()
    frame = page.locator('#exam-photo iframe')
    expect(frame).to_be_visible()
    page.locator('#words').fill('手動編輯')
    frame.evaluate("el => el.contentWindow.postMessage('go', location.origin)")
    button = page.get_by_role('button', name='改用辨識結果')
    expect(button).to_be_visible()
    button_handle = button.element_handle()
    identity(page, child='child-b')
    button_handle.evaluate('(el) => el.click()')
    assert '辨識詞' not in page.locator('#words').input_value()


def t6_clearing_during_photo_is_an_edit(page):
    identity(page)
    page.locator('#words').fill('原有詞語')
    page.route('**/photo/index.html', lambda route: route.fulfill(content_type='text/html', body="""<script>
      onmessage = e => { if (e.data === 'go') parent.postMessage({type:'photo-apply', id:'test', entries:[{word:'辨識詞',pronunciation:['ㄅㄧㄢˋ'],blanks:[1]}]}, location.origin); };
      </script>"""))
    page.locator('[data-source="photo"]').click()
    frame = page.locator('#exam-photo iframe')
    expect(frame).to_be_visible()
    page.locator('#words').fill('')
    frame.evaluate("el => el.contentWindow.postMessage('go', location.origin)")
    expect(page.get_by_role('button', name='改用辨識結果')).to_be_visible()
    expect(page.locator('#words')).to_have_value('')


def t7_worksheet_exam_payload_identity_key_mismatch_refused(page):
    # Same scope value but another identity: only identityKey tells them apart (Wave 5, F4).
    identity(page)
    page.evaluate("""() => { const s=JSON.parse(sessionStorage.getItem('edu-family-scope-v1'));
      sessionStorage.setItem('edu-zh-exam-transfer', JSON.stringify({readings:[{char:'山',zhuyin:'ㄕㄢ'}],
        scope:JSON.stringify([s.owner,s.session,s.family,s.child]), identityKey:'child:other', createdAt:Date.now()})); }""")
    page.goto(page.url.split('/tools/')[0] + '/tools/chinese-exam/')
    page.wait_for_function("() => sessionStorage.getItem('edu-zh-exam-transfer') === null")
    page.wait_for_timeout(300)
    assert '山' not in page.locator('#words').input_value()


def t8_worksheet_silent_expiry_clears_draft_without_preview(page):
    # R1: a draft that never produced a preview must still be cleared when the identity expires.
    identity(page)
    page.goto(page.url.split('/tools/')[0] + '/tools/chinese-worksheet/')
    page.locator('#zh-input').fill('山')
    expect(page.locator('.zh-to-exam')).to_be_enabled()
    page.evaluate("""() => { const x=JSON.parse(sessionStorage.getItem('edu-family-scope-v1')); x.expires=Date.now()/1000-31;
      sessionStorage.setItem('edu-family-scope-v1', JSON.stringify(x)); }""")
    expect(page.locator('#zh-input')).to_have_value('', timeout=8000)
    values = page.locator('.zh-reading-list input, .zh-reading-list select').evaluate_all('els => els.map(e => e.value)')
    assert not any('ㄕㄢ' in v for v in values), values
    assert '山' not in page.locator('body').inner_text()


def t9_unavailable_review_does_not_read_cache(page):
    identity(page)
    def unavailable():
        page.evaluate("""() => { window.EduWeek.readChineseReview = () => ({text:'蘋果', readings:[{char:'蘋', zhuyin:'ㄆㄧㄥˊ'}, {char:'果', zhuyin:'ㄍㄨㄛˇ'}]});
          window.EduFamilySync.getState = () => ({authenticated:true, enabled:true, activeChild:'child-a', phase:'unavailable'});
          dispatchEvent(new Event('edu-family-sync-changed')); }""")
    unavailable()
    page.locator('[data-source="review"]').click()
    page.wait_for_timeout(500)
    assert '蘋' not in page.locator('#words').input_value()
    page.goto(page.url.split('/tools/')[0] + '/tools/chinese-worksheet/')
    unavailable()
    page.locator('.zh-sources [data-source="review"]').click()
    page.wait_for_timeout(500)
    assert '蘋' not in page.locator('#zh-input').input_value()


def t10_ephemeral_can_generate(page):
    page.evaluate("() => sessionStorage.setItem('edu-family-scope-v1', JSON.stringify({familyId:'x',childId:'y'}))")
    page.goto(page.url.split('/tools/')[0] + '/tools/chinese-worksheet/')
    page.locator('#zh-input').fill('山、木')
    page.locator('#zh-generate').click()
    expect(page.locator('.zh-status')).to_contain_text('已產生', timeout=30000)
    page.evaluate("() => { window.EduWeek.readChineseReview = () => ({text:'蘋果',readings:[{char:'蘋',zhuyin:'ㄆㄧㄥˊ'}]}); }")
    page.locator('.zh-sources [data-source="review"]').click()
    page.wait_for_timeout(500)
    assert page.locator('#zh-input').input_value() == '山、木'


def t11_expiry_hides_immediately(page):
    identity(page)
    page.locator('[data-source="custom"]').click()
    page.locator('#words').fill('蘋果 ㄆㄧㄥˊ ㄍㄨㄛˇ')
    page.locator('#generate').click()
    expect(page.locator('#pages .sheet').first).to_be_attached()
    page.evaluate("""() => { const s=JSON.parse(sessionStorage.getItem('edu-family-scope-v1')); s.expires=Date.now()/1000-31; sessionStorage.setItem('edu-family-scope-v1',JSON.stringify(s)); }""")
    page.wait_for_function("() => !document.documentElement.classList.contains('private-visible') || !document.querySelector('#pages .sheet')", timeout=1500)
    expect(page.locator('#words')).to_have_value('', timeout=1500)


def t12_clipboard_fallback_does_not_leak(page):
    page.context.add_init_script("""(() => { window.__execSelections=[]; const original=document.execCommand.bind(document);
      document.execCommand=(...args) => { window.__execSelections.push(String(window.getSelection())); return original(...args); };
      Object.defineProperty(navigator, 'clipboard', {value:{writeText:() => new Promise((resolve,reject) => { window.__clip={resolve,reject}; })}, configurable:true}); })()""")
    page.reload()
    identity(page)
    page.locator('[data-exam-mode="context"]').click()
    page.locator('#ctx-targets-input').fill('蘋果')
    page.locator('#ctx-copy-ai-prompt').click()
    page.wait_for_function('() => window.__clip')
    identity(page, child='child-b')
    page.evaluate("() => window.__clip.reject(new Error('x'))")
    page.wait_for_timeout(500)
    assert not any('蘋果' in v for v in page.locator('textarea, input').evaluate_all('els => els.map(e => e.value)'))
    assert '蘋果' not in page.locator('#ctx-status').inner_text()
    assert not page.evaluate("() => window.__execSelections.some(s => s.includes('蘋果'))")


def main():
    root = Path(sys.argv[1]).resolve()
    channel = sys.argv[2]
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(root)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    scenarios = [t1_worksheet_to_exam_identity_change_refused, t2_worksheet_to_exam_same_identity_ok,
                 t3_lesson_transfer_identity_key_mismatch_refused, t4_photo_result_does_not_overwrite_edit,
                 t5_photo_confirmation_rechecks_identity, t6_clearing_during_photo_is_an_edit,
                 t7_worksheet_exam_payload_identity_key_mismatch_refused, t8_worksheet_silent_expiry_clears_draft_without_preview,
                 t9_unavailable_review_does_not_read_cache, t10_ephemeral_can_generate,
                 t11_expiry_hides_immediately, t12_clipboard_fallback_does_not_leak]
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel=channel)
            for scenario in scenarios:
                ctx = browser.new_context(service_workers='block', locale='zh-TW')
                ctx.route('**/account/family-bootstrap.js', lambda route: route.fulfill(content_type='text/javascript', body=''))
                ctx.route('**/photo-capability.js', lambda route: route.fulfill(content_type='text/javascript', body='export const photoAvailable = true;'))
                ctx.add_init_script(INIT)
                page = ctx.new_page()
                page.goto(f'http://127.0.0.1:{server.server_port}/tools/chinese-exam/')
                try:
                    scenario(page)
                    print('PASS', scenario.__name__, flush=True)
                finally:
                    ctx.close()
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
    print(f'PASS R12B transfer {len(scenarios)}/{len(scenarios)}')


if __name__ == '__main__':
    main()
