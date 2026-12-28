"""Real family identity lifecycle regression tests against a built family preview."""
import argparse
import json
import re
import threading
import traceback
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright
from r11p_google import QuietHandler
from r11ux_family_browser import SDK, PROJECT, OWNER_A, OWNER_B, FAMILY_A, FAMILY_B, CHILD_A, CHILD_B, SDK_FIXTURE


# Keep the same PKCE and RPC implementation as the family browser test, but
# expose the provider's refresh callback and a controllable short-lived JWT.
SDK_LIFECYCLE = SDK_FIXTURE.replace(
    'exp:Math.floor(Date.now()/1000)+7200', 'exp:Math.floor(Date.now()/1000)+20'
).replace(
    'const exchange = (code, flowId) => {', "const exchange = (code, flowId) => { sessionStorage.removeItem('fixture-guest');"
).replace(
    'getSession:async () => result({session:read()}),', "getSession:async () => result({session:sessionStorage.getItem('fixture-guest') ? null : read()}),"
).replace(
    'const session = {user,access_token:', 'const session = {user,refresh_token:"fixture-refresh",access_token:'
).replace(
    '  return {\n    auth:{', '''  let callback = () => {};
  window.fixtureRefresh = () => {
    const session = read();
    const parts = session.access_token.split('.');
    const claim = JSON.parse(atob(parts[1]));
    claim.exp = Math.floor(Date.now()/1000)+7200;
    session.access_token = 'fixture.'+btoa(JSON.stringify(claim)).replace(/=+$/,'')+'.fixture';
    localStorage.setItem(storageKey, JSON.stringify(session));
    callback('TOKEN_REFRESHED', session);
  };
  return {
    auth:{'''
).replace('onAuthStateChange:() => {},', 'onAuthStateChange:(fn) => { callback = fn; },')


def make_routes(base, owner):
    records = {}
    headers = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'x-fixture-owner',
               'Access-Control-Allow-Methods': 'POST, OPTIONS'}

    def route(r):
        req = r.request
        if req.url.startswith(base + '/'):
            return r.continue_()
        if req.url == SDK:
            return r.fulfill(content_type='text/javascript', headers=headers, body=SDK_LIFECYCLE)
        if req.url.startswith(PROJECT + '/auth/v1/authorize?'):
            assert parse_qs(urlsplit(req.url).query)['next'] == [base + '/account/sync.html']
            return r.fulfill(status=302, headers={'Location': base + '/account/sync.html?code=' + owner[0]})
        if req.url.startswith(PROJECT + '/rest/v1/rpc/'):
            if req.method == 'OPTIONS':
                return r.fulfill(status=204, headers=headers)
            name, data = req.url.rsplit('/', 1)[1], req.post_data_json or {}
            current_owner = req.headers.get('x-fixture-owner')
            assert current_owner in (OWNER_A, OWNER_B)
            if name == 'hub_family_children_v1':
                reply = {'familyId': FAMILY_A if current_owner == OWNER_A else FAMILY_B, 'children': [{'id': CHILD_A, 'primary': True}, {'id': CHILD_B, 'primary': False}]}
            elif name == 'read_family_backup':
                return r.fulfill(status=503, headers=headers, content_type='application/json', body='{"code":"PGRST202"}')
            else:
                child = data.get('p_child_id')
                assert data.get('p_family_id') == FAMILY_A and child in (CHILD_A, CHILD_B), (name, data)
                record = records.get(child, {'revision': 0, 'snapshot': None})
                if name == 'hub_read_child_v1':
                    reply = {'familyId': FAMILY_A, 'childId': child, **record}
                elif name == 'hub_save_child_v1':
                    assert data['p_expected_revision'] == record['revision']
                    reply = record['revision'] + 1
                    records[child] = {'revision': reply, 'snapshot': data['p_snapshot']}
                else:
                    raise AssertionError(name)
            return r.fulfill(status=200, headers=headers, content_type='application/json', body=json.dumps(reply))
        return r.abort()
    return route


def wait_state(page, expression):
    page.wait_for_function('() => { const s = window.EduFamilySync?.getState(); return !!s && (' + expression + '); }')


def login(page, base, child=False):
    page.goto(base + '/account/')
    wait_state(page, "s.phase === 'guest'")
    page.get_by_role('button', name='使用 Google 帳號登入').click()
    wait_state(page, "s.phase === 'ready' && s.authenticated")
    page.goto(base + '/workbench/')
    wait_state(page, "s.phase === 'ready'")
    if child:
        page.evaluate('(id) => EduFamilySync.enable(id)', CHILD_A)
        wait_state(page, "s.phase === 'ready' && s.enabled")
    page.goto(base + '/tools/chinese-exam/')
    wait_state(page, "s.phase === 'ready'")
    assert page.evaluate("!EduFamilySync.getToolIdentity || EduFamilySync.getToolIdentity().status === 'valid'")


def exam(page, grade=False):
    page.locator('[data-source="custom"]').click()
    page.locator('#words').fill('學校 ㄒㄩㄝˊ ㄒㄧㄠˋ')
    page.locator('#generate').click()
    expect(page.locator('#print')).to_be_enabled()
    assert page.locator('#pages .sheet').count() > 0
    if grade:
        page.locator('#answers').click()
        page.locator('#retest-panel input[type=checkbox]').first.check()
        page.locator('#retest-save-only').click()
        # Retest writes are async (serialized under a Web Lock): wait until the row persisted.
        page.wait_for_function("() => Object.keys(localStorage).some(k => k.startsWith('edu-retest-bank-v1:') && localStorage.getItem(k).includes('學校'))")


def banks(page):
    return page.evaluate("""() => Object.fromEntries(Object.keys(localStorage)
      .filter(k => k.startsWith('edu-retest-bank-v1:')).map(k => [k, localStorage.getItem(k)]))""")


def expired(page):
    page.clock.fast_forward(55000)
    page.emulate_media(media='print')
    expect(page.locator('#pages')).to_be_hidden(timeout=8000)
    page.emulate_media(media='screen')
    page.locator('#print').evaluate('(el) => el.click()')
    page.locator('#generate').evaluate('(el) => el.click()')
    assert page.evaluate('window.printCalls') == 0
    expect(page.locator('#pages')).not_to_contain_text('學校')
    assert page.evaluate("EduFamilySync.getToolIdentity().status") == 'invalid'


def mobile_print_lifecycle(page, base):
    login(page, base, child=True)
    page.evaluate('window.fixtureRefresh()')
    page.goto(base + '/tools/chinese-worksheet/')
    wait_state(page, "s.phase === 'ready' && s.enabled")
    page.wait_for_function("() => typeof document.querySelector('.zh-engine')?.contentWindow?.renderSheets === 'function'")
    page.locator('#zh-input').fill('山水')
    page.locator('#zh-generate').click()
    expect(page.locator('#zh-print')).to_be_enabled(timeout=60000)

    page.evaluate('''() => {
        window.open = () => null;
        window.revokedPrintUrls = [];
        const revoke = URL.revokeObjectURL;
        URL.revokeObjectURL = url => {
            window.revokedPrintUrls.push(url);
            revoke(url);
        };
    }''')
    page.locator('#zh-print').click()
    fallback = page.get_by_role('button', name='開啟完整 PDF 列印')
    expect(fallback).to_be_visible(timeout=100000)
    page.evaluate('''() => {
        window.open = () => (window.pdfPreview = {
            document: {body: {}}, closed: false,
            location: {replace(url) { window.previewBlob = url; }},
            close() { this.closed = true; },
        });
    }''')
    fallback.click()
    assert page.evaluate("window.previewBlob?.startsWith('blob:')")
    assert not page.evaluate('window.pdfPreview.closed')

    remaining = page.evaluate('EduFamilySync.getToolIdentity().expires * 1000 - Date.now()')
    assert remaining > 0
    page.clock.fast_forward(int(remaining) + 1000)
    assert page.evaluate("EduFamilySync.getToolIdentity().status") == 'refreshing'
    assert page.evaluate('window.pdfPreview.closed && window.revokedPrintUrls.includes(window.previewBlob)')
    expect(page.locator('.zh-pdf-print-fallback')).to_have_count(0)
    page.evaluate('window.fixtureRefresh()')
    expect(page.locator('#zh-print')).to_be_enabled()
    expect(page.locator('#zh-input')).to_have_value('山水')


def scenario(page, base, number, context):
    if number == 12:
        return mobile_print_lifecycle(page, base)
    login(page, base, child=number in (3, 4, 5, 6, 9, 11))
    if number == 11:
        exam(page)
        page.locator('#words').fill('draft')
        page.wait_for_function("() => sessionStorage.getItem('edu-lesson-draft-v1-exam')?.includes('draft')")
        page.clock.fast_forward(21000)
        page.evaluate("Object.defineProperty(document, 'visibilityState', {value:'visible', configurable:true}); document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new StorageEvent('storage', {key:'write-practice-auth:' + " + json.dumps(PROJECT) + "}));")
        assert page.evaluate("EduFamilySync.getToolIdentity().status") == 'refreshing'
        assert page.evaluate("EduFamilySync.getState().activeChild") == CHILD_A
        expect(page.locator('#words')).to_have_value('draft')
        assert 'draft' in page.evaluate("sessionStorage.getItem('edu-lesson-draft-v1-exam')")
        page.evaluate('window.fixtureRefresh()')
        wait_state(page, 's.authenticated')
        assert page.evaluate('EduFamilySync.getState().activeChild') == CHILD_A
        expect(page.locator('#words')).to_have_value('draft')
        return
    if number in (8, 10):
        if number == 8:
            page.locator('[data-exam-mode="context"]').click()
            page.locator('#ctx-title').fill('私人文章測試甲')
            page.locator('#ctx-article').fill('操場上有陽光。')
            page.locator('#ctx-targets-input').fill('陽光')
            page.evaluate("document.querySelector('.ctx-library').open = true")
            page.locator('#ctx-save-article').click()
            expect(page.locator('#ctx-saved-list')).to_contain_text('私人文章測試甲')
        else:
            page.goto(base + '/tools/chinese-worksheet/?new=1')
            wait_state(page, "s.phase === 'ready'")
            page.locator('#zh-input').fill('山')
            page.evaluate('''async () => {
              const m = await import('/lesson-transfer.js');
              sessionStorage.setItem('edu-zh-exam-transfer', JSON.stringify({readings:[{char:'山',zhuyin:'ㄕㄢ'}],
                scope:m.checkedLessonScope().value, identityKey:m.captureToolScope().identityKey, createdAt:Date.now()}));
            }''')
        sibling = context.new_page()
        sibling.goto(base + '/account/')
        wait_state(sibling, "s.phase === 'ready' && s.authenticated")
        sibling.evaluate("sessionStorage.setItem('fixture-guest', '1')")
        owner = context._fixture_owner
        owner[0] = OWNER_B
        login(sibling, base)
        assert sibling.evaluate('(key) => JSON.parse(localStorage.getItem(key)).user.id', 'write-practice-auth:' + PROJECT) == OWNER_B
        if number == 10:
            assert page.evaluate("sessionStorage.getItem('edu-zh-exam-transfer')")
        page.goto(base + '/tools/chinese-exam/')
        wait_state(page, "s.phase === 'ready' && s.authenticated")
        if number == 8:
            page.locator('[data-exam-mode="context"]').click()
            expect(page.locator('#ctx-saved-list')).not_to_contain_text('私人文章測試甲')
            assert page.evaluate("Object.keys(localStorage).some(k => k.startsWith('edu-context-exam-saved-v1:') && localStorage.getItem(k).includes('私人文章測試甲'))")
            # The signed-in-local partition is derived from the verified account (Wave 5, F1).
            scope = page.evaluate("import('/lesson-transfer.js').then(m => m.checkedLessonScope()?.value)")
            assert scope and OWNER_B in scope and OWNER_A not in scope, f'Expected B local scope, got {scope!r}'
        else:
            # The page refuses the other account's words a moment after sign-in is ready. Look at the
            # words only when it has decided, or a late arrival would go unnoticed.
            page.wait_for_function("() => sessionStorage.getItem('edu-zh-exam-transfer') === null")
            assert '山' not in page.locator('#words').input_value()
        return
    if number == 9:
        exam(page)
        page.locator('#words').fill('草稿 ㄘㄠˇ ㄍㄠˇ')
        page.wait_for_function("() => sessionStorage.getItem('edu-lesson-draft-v1-exam')?.includes('草稿')")
        page.clock.fast_forward(21000)
        assert page.evaluate("JSON.parse(sessionStorage.getItem('edu-family-scope-v1')).expires * 1000 <= Date.now()")
        expect(page.locator('html')).not_to_have_class(re.compile(r'\bprivate-visible\b'))
        expect(page.locator('#pages')).to_be_hidden()
        expect(page.locator('#words')).to_have_value('草稿 ㄘㄠˇ ㄍㄠˇ')
        assert '草稿' in page.evaluate("sessionStorage.getItem('edu-lesson-draft-v1-exam')")
        page.evaluate('window.fixtureRefresh()')
        page.clock.fast_forward(5000)
        expect(page.locator('#pages')).to_be_visible()
        expect(page.locator('#words')).to_have_value('草稿 ㄘㄠˇ ㄍㄠˇ')
        assert '草稿' in page.evaluate("sessionStorage.getItem('edu-lesson-draft-v1-exam')")
        return
    if number == 7:
        page.goto(base + '/tools/chinese-worksheet/?new=1')
        wait_state(page, "s.phase === 'ready'")
        page.locator('#zh-input').fill('山水')
        page.locator('#zh-generate').click()
        assert page.locator('.zh-page-frame').count() > 0
        auth = page.evaluate('(key) => localStorage.getItem(key)', 'write-practice-auth:' + PROJECT)
        assert auth
        page.clock.fast_forward(55000)
        page.emulate_media(media='print')
        expect(page.locator('.zh-page-frame')).to_have_count(0, timeout=8000)
        expect(page.locator('#zh-print')).to_be_disabled()
        expect(page.locator('#zh-download')).to_be_disabled()
        assert page.evaluate('window.printCalls') == 0
        assert page.evaluate('(key) => localStorage.getItem(key)', 'write-practice-auth:' + PROJECT) == auth
        return
    exam(page, grade=number in (4, 5))
    auth = page.evaluate('(key) => localStorage.getItem(key)', 'write-practice-auth:' + PROJECT)
    assert auth
    if number in (1, 3):
        expired(page)
        assert page.evaluate('(key) => localStorage.getItem(key)', 'write-practice-auth:' + PROJECT) == auth
    elif number == 2:
        page.evaluate("window.dispatchEvent(new Event('beforeprint'))")
        expect(page.locator('html')).to_have_class(re.compile(r'\bprint-allowed\b'))
        page.emulate_media(media='print')
        expect(page.locator('#pages')).to_be_visible()
        page.clock.fast_forward(21000)
        assert page.evaluate("EduFamilySync.getToolIdentity().status") == 'refreshing'
        assert page.locator('#pages .sheet').count() > 0
        expect(page.locator('html')).not_to_have_class(re.compile(r'\bprint-allowed\b'))
        expect(page.locator('html')).not_to_have_class(re.compile(r'\bprivate-visible\b'))
        expect(page.locator('#pages')).to_be_hidden()
        page.emulate_media(media='screen')
        page.locator('#print').evaluate('(el) => el.click()')
        assert page.evaluate('window.printCalls') == 0
        page.evaluate('window.fixtureRefresh()')
        page.clock.fast_forward(5000)
        expect(page.locator('#print')).to_be_enabled(timeout=8000)
        assert page.locator('#pages .sheet').count() > 0
        expect(page.locator('#pages')).to_be_visible()
        page.locator('#print').click()
        assert page.evaluate('window.printCalls') == 1
        page.clock.fast_forward(5000)
        page.emulate_media(media='print')
        expect(page.locator('#pages')).to_be_hidden()
        page.emulate_media(media='screen')
        assert page.evaluate('(key) => localStorage.getItem(key)', 'write-practice-auth:' + PROJECT) != auth
    elif number == 4:
        before = banks(page)
        assert len(before) == 1
        page.locator('[data-exam-mode="context"]').click()
        page.locator('#ctx-title').fill('孩子甲專用文章')
        page.locator('#ctx-article').fill('操場上有陽光。')
        page.locator('#ctx-targets-input').fill('陽光')
        page.evaluate("document.querySelector('.ctx-library').open = true")
        page.locator('#ctx-save-article').click()
        expect(page.locator('#ctx-saved-list')).to_contain_text('孩子甲專用文章')
        page.locator('[data-exam-mode="words"]').click()
        exam(page)
        page.goto(base + '/workbench/')
        wait_state(page, "s.phase === 'ready' && s.enabled")
        page.evaluate('(id) => EduFamilySync.selectChild(id)', CHILD_B)
        wait_state(page, "s.phase === 'ready' && s.activeChild === '" + CHILD_B + "'")
        page.goto(base + '/tools/chinese-exam/')
        wait_state(page, "s.phase === 'ready'")
        assert '學校' not in page.locator('body').inner_text()
        page.locator('[data-exam-mode="context"]').click()
        assert '孩子甲專用文章' not in page.locator('#ctx-saved-list').inner_text()
        page.locator('[data-exam-mode="words"]').click()
        page.locator('[data-source="review"]').click()
        expect(page.locator('#retest-bank-panel')).to_be_hidden()
        page.goto(base + '/workbench/')
        wait_state(page, "s.phase === 'ready'")
        page.evaluate('(id) => EduFamilySync.selectChild(id)', CHILD_A)
        wait_state(page, "s.phase === 'ready' && s.activeChild === '" + CHILD_A + "'")
        page.goto(base + '/tools/chinese-exam/')
        wait_state(page, "s.phase === 'ready'")
        page.locator('[data-source="review"]').click()
        expect(page.locator('#retest-bank-panel')).to_contain_text('學校')
        assert banks(page) == before
    elif number in (5, 6):
        before = banks(page)
        if number == 5:
            assert before
            page.evaluate('''async key => new Promise((resolve, reject) => {
              const open = indexedDB.open('edu-family-learning-v1', 1);
              open.onerror = () => reject(open.error);
              open.onsuccess = () => {
                const db = open.result, tx = db.transaction('queue', 'readwrite');
                const store = tx.objectStore('queue'), request = store.get(key);
                request.onsuccess = () => {
                  const record = request.result;
                  record.draft = {base:record.cloud.revision, id:crypto.randomUUID(), snapshot:record.cloud.snapshot};
                  store.put(record, key);
                };
                tx.oncomplete = () => { db.close(); resolve(); };
                tx.onerror = () => reject(tx.error);
              };
            })''', f'{PROJECT}/{OWNER_A}/{FAMILY_A}/{CHILD_A}')
            assert page.evaluate('async () => (await EduFamilySync.previewSignOut()).pending.length') == 1
        if number == 6:
            sibling = context.new_page()
            scope = page.evaluate("sessionStorage.getItem('edu-family-scope-v1')")
            sibling.add_init_script('sessionStorage.setItem("edu-family-scope-v1", ' + json.dumps(scope) + ')')
            sibling.goto(base + '/tools/chinese-exam/')
            wait_state(sibling, "s.phase === 'ready' && s.enabled")
            exam(sibling)
        page.evaluate('async () => { await EduFamilySync.previewSignOut(); await EduFamilySync.signOut({discardPending:true}); }')
        page.wait_for_url('**/account/')
        assert banks(page) == before
        if number == 6:
            sibling.wait_for_url('**/account/', timeout=8000)
            sibling.emulate_media(media='print')
            assert '學校' not in sibling.locator('body').inner_text()
            expect(sibling.locator('#pages')).to_have_count(0)
        else:
            page.goto(base + '/tools/chinese-exam/')
            wait_state(page, "s.phase === 'guest'")
            assert '學校' not in page.locator('body').inner_text()
            login(page, base, child=True)
            page.locator('[data-source="review"]').click()
            expect(page.locator('#retest-bank-panel')).to_contain_text('學校')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--directory', required=True, type=Path)
    parser.add_argument('--channel', choices=('chrome', 'chromium'), default='chromium')
    args = parser.parse_args()
    assert (args.directory / 'account/family-sync.js').is_file(), 'Expected a built family preview'
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=str(args.directory.resolve())))
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    failures = []
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel=None if args.channel == 'chromium' else args.channel)
            base = f'http://127.0.0.1:{server.server_port}'
            for number in range(1, 13):
                options = pw.devices['iPhone 13'] if number == 12 else {}
                context = browser.new_context(service_workers='block', locale='zh-TW', **options)
                context._fixture_owner = [OWNER_A]
                context.route('**/*', make_routes(base, context._fixture_owner))
                context.add_init_script('window.printCalls = 0; window.print = () => window.printCalls++;')
                page = context.new_page()
                page.set_default_timeout(8000)
                page.clock.install()
                try:
                    scenario(page, base, number, context)
                    print(f'PASS scenario {number}', flush=True)
                except Exception as error:
                    failures.append(number)
                    print(f'FAIL scenario {number}: {error}', flush=True)
                    traceback.print_exc()
                finally:
                    context.close()
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
        thread.join()
    if failures:
        raise SystemExit('Failed scenarios: ' + ', '.join(map(str, failures)))
    print('PASS R12B lifecycle 12/12')


if __name__ == '__main__':
    main()
