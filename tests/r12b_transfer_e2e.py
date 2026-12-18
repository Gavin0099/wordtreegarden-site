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
    expect(page.locator('#words')).to_have_value('')
    assert page.evaluate("sessionStorage.getItem('edu-lesson-tool-transfer-v1')") is None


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
    page.wait_for_function("sessionStorage.getItem('edu-zh-exam-transfer') === null")
    page.wait_for_timeout(300)
    assert '山' not in page.locator('#words').input_value()


def main():
    root = Path(sys.argv[1]).resolve()
    channel = sys.argv[2]
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(root)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    scenarios = [t1_worksheet_to_exam_identity_change_refused, t2_worksheet_to_exam_same_identity_ok,
                 t3_lesson_transfer_identity_key_mismatch_refused, t4_photo_result_does_not_overwrite_edit,
                 t5_photo_confirmation_rechecks_identity, t6_clearing_during_photo_is_an_edit,
                 t7_worksheet_exam_payload_identity_key_mismatch_refused]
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
