"""Exercise the real Family bootstrap with controlled module and login delays."""
import argparse
from datetime import datetime, timedelta, timezone
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
import threading

from playwright.sync_api import expect, sync_playwright
from r11p_google import QuietHandler
from r11ux_family_browser import CHILD_B, OWNER_A, PROJECT, SDK
from r12b_lifecycle_e2e import SDK_LIFECYCLE, make_routes, wait_state


WAITING = '登入確認較久，仍在連線'
FAILED = '家庭帳號載入失敗，請重新整理後再試。'
DELAYED_SDK = SDK_LIFECYCLE.replace(
    'getSession:async () => result(',
    '''getSession:async () => {
      await new Promise(resolve => { window.fixtureFinishLogin = resolve; });
      if (read()) window.fixtureRefresh();
      return result(''',
).replace("? null : read()}),", "? null : read()});\n    },")


def login(page, base):
    page.goto(base + '/account/')
    wait_state(page, "s.phase === 'guest'")
    page.get_by_role('button', name='使用 Google 帳號登入').click()
    wait_state(page, "s.phase === 'ready' && s.authenticated")


def expire_session(page):
    page.evaluate('''project => {
      const key = 'write-practice-auth:' + project;
      const session = JSON.parse(localStorage.getItem(key));
      const claim = JSON.parse(atob(session.access_token.split('.')[1]));
      claim.exp = Math.floor(Date.now()/1000) - 1;
      session.access_token = 'fixture.' + btoa(JSON.stringify(claim)).replace(/=+$/, '') + '.fixture';
      localStorage.setItem(key, JSON.stringify(session));
      const selection = EduFamilyLearning.selection();
      if (selection) EduFamilyLearning.select({...selection, expires: claim.exp});
    }''', PROJECT)


def pause_bootstrap(page, base, path):
    start = datetime.now(timezone.utc)
    page.clock.install(time=start)
    page.clock.pause_at(start + timedelta(seconds=1))
    page.goto(base + path)
    page.evaluate('''() => {
      window.fixtureReady = false;
      EduFamilyLearning.ready.then(() => { window.fixtureReady = true; });
    }''')
    page.clock.run_for(14999)
    assert not page.evaluate('window.fixtureReady'), 'bridge.ready settled before 15 seconds'
    page.clock.run_for(1)
    assert page.evaluate('window.fixtureReady'), 'bridge.ready still pending at 15 seconds'


def delayed_login(browser, base, path):
    context = browser.new_context(service_workers='block')
    routes = make_routes(base, [OWNER_A])
    delayed = False

    def route(request):
        if delayed and request.request.url == SDK:
            return request.fulfill(content_type='text/javascript', body=DELAYED_SDK,
                                   headers={'Access-Control-Allow-Origin': '*'})
        return routes(request)

    context.route('**/*', route)
    page = context.new_page()
    try:
        login(page, base)
        expire_session(page)
        delayed = True
        pause_bootstrap(page, base, path)
        status = page.locator('#account-status' if path == '/account/' else '#family-status')
        before = status.inner_text()
        expect(page.get_by_role('button', name='重新整理')).to_be_visible()
        page.clock.resume()
        page.wait_for_function('() => typeof window.fixtureFinishLogin === "function"')
        page.evaluate('window.fixtureFinishLogin()')
        wait_state(page, "s.phase === 'ready' && s.authenticated")
        expect(status).to_contain_text('已登入')
        expect(status).not_to_contain_text(FAILED)
        assert WAITING in before and FAILED not in before, before
        expect(page.get_by_role('button', name='重新整理')).to_have_count(0)
    finally:
        context.close()


def delayed_module(browser, base, *, after_timeout, failure=None):
    context = browser.new_context(service_workers='block')
    requests = []
    routes = make_routes(base, [OWNER_A])

    def route(request):
        if request.request.url == base + '/account/family-sync.js':
            requests.append(request)
            return
        return routes(request)

    context.route('**/*', route)
    if failure:
        context.add_init_script("localStorage.setItem('write-practice-auth:synthetic', 'fixture');")
    if failure == 'initialize':
        # The real module runs, and its assignment from initialize() rejects.
        context.add_init_script("Object.defineProperty(window, 'EduFamilySync', {value: undefined});")
    page = context.new_page()
    status = page.locator('#account-status')
    try:
        if after_timeout:
            pause_bootstrap(page, base, '/account/')
            expect(status).to_contain_text(WAITING)
            expect(page.get_by_role('button', name='重新整理')).to_be_visible()
            assert page.evaluate('!window.EduFamilySync')
            assert page.evaluate('''async () => {
              const {captureToolScope} = await import('/lesson-transfer.js');
              return captureToolScope()?.identityKey ?? null;
            }''') == (None if failure else 'guest')
        else:
            page.goto(base + '/account/')
        assert len(requests) == 1
        if failure == 'import':
            requests[0].abort()
        else:
            requests[0].continue_()
        if after_timeout:
            page.clock.resume()
        if failure:
            expect(status).to_have_text(FAILED)
            expect(page.get_by_role('button', name='重新整理')).to_be_visible()
            assert page.evaluate("EduFamilyLearning.readToolScope().status") == 'invalid'
        else:
            expect(page.get_by_role('button', name='使用 Google 帳號登入')).to_be_visible()
            wait_state(page, "s.phase === 'guest'")
            assert not page.evaluate('EduFamilyLearning.loadFailed')
    finally:
        context.close()


def selected_child(browser, base):
    context = browser.new_context(service_workers='block')
    routes = make_routes(base, [OWNER_A])
    delayed = False
    reads = []

    def route(request):
        url = request.request.url
        if delayed and url == SDK:
            return request.fulfill(content_type='text/javascript', body=DELAYED_SDK,
                                   headers={'Access-Control-Allow-Origin': '*'})
        if delayed and url.endswith('/hub_read_child_v1') and request.request.method == 'POST':
            reads.append(request.request.post_data_json['p_child_id'])
        return routes(request)

    context.route('**/*', route)
    page = context.new_page()
    try:
        login(page, base)
        page.evaluate('(child) => EduFamilySync.enable(child)', CHILD_B)
        wait_state(page, 's.enabled && s.phase === "ready"')
        scope = page.evaluate('EduWeek.readScope().value')
        page.evaluate('''async () => {
          const {writeLessonState, contextDraftKey} = await import('/lesson-session.js');
          writeLessonState(contextDraftKey, {title:'孩子乙的草稿', article:'孩子乙的文章',
            targetsText:'', occurrences:[]}, EduWeek.readScope().value);
          sessionStorage.setItem('edu-lesson-draft-v1-worksheet', JSON.stringify({scope:null,data:'訪客草稿'}));
        }''')
        expire_session(page)
        delayed = True
        pause_bootstrap(page, base, '/tools/chinese-exam/')
        assert page.evaluate('''async scope => {
          const {checkedLessonScope, readToolScope, captureToolScope} = await import('/lesson-transfer.js');
          const {readLessonState, writeLessonState, contextDraftKey, draftKey} = await import('/lesson-session.js');
          if (readToolScope().status !== 'invalid' || checkedLessonScope() || captureToolScope()) return false;
          if (readLessonState(contextDraftKey) !== null || readLessonState(draftKey('worksheet')) !== null) return false;
          writeLessonState(contextDraftKey, {title:'禁止寫入孩子'}, scope);
          writeLessonState(draftKey('worksheet'), '禁止寫入訪客', null);
          return JSON.parse(sessionStorage.getItem(contextDraftKey)).data.title === '孩子乙的草稿' &&
            JSON.parse(sessionStorage.getItem(draftKey('worksheet'))).data === '訪客草稿';
        }''', scope)
        page.locator('#ctx-title').evaluate('''input => {
          input.value = '逾時期間未綁定的文字';
          input.dispatchEvent(new Event('input', {bubbles:true}));
        }''')
        assert reads == []
        page.clock.resume()
        page.wait_for_function('() => typeof window.fixtureFinishLogin === "function"')
        page.evaluate('window.fixtureFinishLogin()')
        wait_state(page, "s.phase === 'ready' && s.authenticated && !EduFamilyLearning.loadPending")
        tool = page.evaluate('EduFamilyLearning.readToolScope()')
        assert tool['status'] == 'valid', tool
        assert page.evaluate('EduFamilySync.getState().activeChild') == CHILD_B
        assert page.evaluate('EduWeek.readScope().value') == scope
        assert reads and set(reads) == {CHILD_B}
        expect(page.locator('#ctx-title')).to_have_value('孩子乙的草稿')
        page.locator('[data-source="custom"]').click()
        page.locator('#words').fill('學校 ㄒㄩㄝˊ ㄒㄧㄠˋ')
        page.locator('#generate').click()
        expect(page.locator('#print')).to_be_enabled()
    finally:
        context.close()


def signed_in_local(browser, base):
    context = browser.new_context(service_workers='block')
    routes = make_routes(base, [OWNER_A])
    delayed = False

    def route(request):
        if delayed and request.request.url == SDK:
            return request.fulfill(content_type='text/javascript', body=DELAYED_SDK,
                                   headers={'Access-Control-Allow-Origin': '*'})
        return routes(request)

    context.route('**/*', route)
    page = context.new_page()
    try:
        login(page, base)
        expire_session(page)
        delayed = True
        pause_bootstrap(page, base, '/tools/chinese-exam/')
        expect(page.locator('#ctx-save-article')).to_be_disabled()
        page.clock.resume()
        page.wait_for_function('() => typeof window.fixtureFinishLogin === "function"')
        page.evaluate('window.fixtureFinishLogin()')
        wait_state(page, "s.phase === 'ready' && s.authenticated && !s.enabled && !EduFamilyLearning.loadPending")
        expect(page.locator('#ctx-save-article')).to_be_enabled()
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--directory', required=True, type=Path)
    parser.add_argument('--channel', default='chrome')
    args = parser.parse_args()
    assert (args.directory / 'account/family-sync.js').is_file(), 'Build Family first'
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=args.directory)) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(channel=None if args.channel == 'chromium' else args.channel)
                base = f'http://127.0.0.1:{server.server_port}'
                delayed_login(browser, base, '/account/')
                delayed_login(browser, base, '/workbench/')
                delayed_module(browser, base, after_timeout=True)
                for failure in ('import', 'initialize'):
                    for after_timeout in (False, True):
                        delayed_module(browser, base, after_timeout=after_timeout, failure=failure)
                selected_child(browser, base)
                signed_in_local(browser, base)
                browser.close()
        finally:
            server.shutdown()
            thread.join()
    print('PASS Family bootstrap timeout recovery')


if __name__ == '__main__':
    main()
