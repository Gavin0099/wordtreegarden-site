import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from r11ux_curriculum_private_helper import loopback
from ux300_cur_picker import fixture_catalog, restrict_to_loopback


def check_pending_child(browser, base, directory, switch):
    with browser.new_context(service_workers='block') as ctx:
        restrict_to_loopback(ctx, base)
        ctx.route('**/lesson-catalog.js', lambda route: route.fulfill(content_type='text/javascript', body=fixture_catalog(directory)))
        ctx.add_init_script("""(() => {
          window.child = {owner:'o',session:'s',family:'f',child:'a',expires:4102444800};
          sessionStorage.setItem('edu-family-scope-v1', JSON.stringify(child));
          window.verified = false;
          window.EduFamilyLearning = {active:()=>verified, selection:()=>verified ? child : null,
            store:{curriculumPreference:()=>null}, ready:new Promise(resolve => window.verify = () => {verified=true; resolve();})};
          window.EduFamilySync = {getState:()=>({authenticated:verified,enabled:verified,activeChild:child.child,configured:true,phase:'ready'})};
        })()""")
        ctx.route('**/picker-test', lambda route: route.fulfill(content_type='text/html', body='<meta charset="utf-8"><script src="/week.js"></script><main></main>'))
        page = ctx.new_page()
        page.goto(base + '/picker-test')
        page.evaluate("""async () => {const {mountLessonPicker}=await import('/lesson-picker.js'); window.applied=''; window.api=mountLessonPicker(document.querySelector('main'),{onApply:text=>{window.applied=text; return true}}); await api.ready;}""")
        page.locator('[data-field=publisher]').select_option('\u5eb7\u8ed2')
        page.locator('[data-list] input[value="1"]').check()
        if switch:
            page.evaluate("child.child='b'; sessionStorage.setItem('edu-family-scope-v1', JSON.stringify(child)); window.dispatchEvent(new Event('edu-family-scope-change'))")
        page.evaluate('verify()')
        page.evaluate('EduFamilyLearning.ready')
        if switch:
            assert page.evaluate('api.getSelection()') is None
            assert page.locator('[data-list] input:checked').count() == 0
            assert not page.evaluate('applied')
        else:
            page.locator('[data-apply]').click()
            expect(page.locator('[data-result]')).to_contain_text('\u5df2\u5e36\u5165')
            assert page.evaluate('applied')


def check(browser, base, directory):
    with browser.new_context(service_workers='block') as ctx:
        restrict_to_loopback(ctx, base)
        ctx.route('**/lesson-catalog.js', lambda route: route.fulfill(content_type='text/javascript', body=fixture_catalog(directory)))
        ctx.add_init_script('window.testBarrier = new Promise(resolve => window.releaseFamily = resolve);')
        # A bridge initially exists without its sync state, as in the bootstrap.
        ctx.route('**/picker-test', lambda route: route.fulfill(content_type='text/html', body='<meta charset="utf-8"><script src="/week.js"></script><script>window.EduFamilyLearning={active:()=>false,selection:()=>null,ready:window.testBarrier.then(()=>{window.EduFamilySync={getState:()=>({authenticated:false,enabled:false,configured:false,phase:"disabled"})}})}</script><main></main>'))
        page = ctx.new_page()
        page.goto(base + '/picker-test')
        page.evaluate("""async () => {const {mountLessonPicker}=await import('/lesson-picker.js'); window.applied=''; window.api=mountLessonPicker(document.querySelector('main'),{onApply:text=>{window.applied=text; return true}}); await api.ready;}""")
        page.locator('[data-field=publisher]').select_option('康軒')
        page.locator('[data-list] input[value="1"]').check()
        page.locator('[data-apply]').click()
        expect(page.locator('[data-result]')).to_contain_text('\u6b63\u5728\u78ba\u8a8d')
        assert not page.evaluate('applied')
        page.evaluate('releaseFamily()')
        page.evaluate('EduFamilyLearning.ready')
        page.locator('[data-apply]').click()
        expect(page.locator('[data-result]')).to_contain_text('已帶入')
        assert page.evaluate('applied')
        page.evaluate("sessionStorage.setItem('edu-family-scope-v1', JSON.stringify({owner:'o',session:'s',family:'f',child:'b',expires:4102444800})); window.applied=''")
        assert page.evaluate('api.getSelection()') is None
        page.locator('[data-apply]').click()
        assert not page.evaluate('applied')



def check_local_isolation(browser, base, directory):
    with browser.new_context(service_workers='block') as ctx:
        restrict_to_loopback(ctx, base)
        ctx.route('**/lesson-catalog.js', lambda route: route.fulfill(content_type='text/javascript', body=fixture_catalog(directory)))
        ctx.add_init_script("""(() => {
          window.mode = 'guest';
          const child = {owner:'o',session:'s',family:'f',child:'a',expires:4102444800};
          window.EduFamilyLearning = {active:()=>mode === 'child', selection:()=>mode === 'child' ? child : null,
            ready:Promise.resolve(), store:{curriculumPreference:()=>null, saveCurriculumPreference:()=>{throw Error('unexpected sync')}}};
          window.EduFamilySync = {getState:()=>({authenticated:mode !== 'guest',enabled:mode === 'child',
            activeChild:mode === 'child' ? 'a' : null,phase:mode === 'guest' ? 'guest' : 'ready'})};
          window.changeMode = next => {mode=next; if(next === 'child') sessionStorage.setItem('edu-family-scope-v1', JSON.stringify(child));
            else sessionStorage.removeItem('edu-family-scope-v1'); window.dispatchEvent(new Event('edu-family-sync-changed'));};
        })()""")
        page = ctx.new_page()
        page.goto(base + '/tools/chinese-worksheet/')
        editor = page.locator('#zh-input')
        editor.fill('山')
        page.evaluate("localStorage.setItem('test-guest-curriculum-preference', 'guest-value')")
        guest = page.evaluate("sessionStorage.getItem('edu-lesson-draft-v1-worksheet')")
        assert guest and '山' in guest
        week = page.evaluate("""() => {
          const recipe = {text:'山', readings:[{char:'山',zhuyin:''}]};
          localStorage.setItem('edu-week-v1-zh', JSON.stringify(recipe));
          localStorage.setItem('edu-week-v1-en', 'legacy-en');
          localStorage.setItem('edu-week-v2', JSON.stringify({version:2, subjects:{zh:{recipe,auto:true},en:null}}));
          return ['edu-week-v1-zh','edu-week-v1-en','edu-week-v2'].map(k => localStorage.getItem(k));
        }""")
        page.evaluate("changeMode('local')")
        expect(editor).to_have_value('')
        assert page.evaluate('EduWeek.readChineseForExam()') is None
        expect(page.locator('.week-panel [data-save]')).to_be_disabled()
        expect(page.locator('.week-panel [data-forget]')).to_be_disabled()
        expect(page.locator('.week-panel .week-status')).to_contain_text('/account/')
        assert page.evaluate("['edu-week-v1-zh','edu-week-v1-en','edu-week-v2'].map(k => localStorage.getItem(k))") == week
        page.locator('[data-source=textbook]').click()
        picker = page.locator('.lesson-picker')
        picker.locator('[data-field=publisher]').select_option('康軒')
        picker.locator('[data-list] input[value="1"]').check()
        picker.locator('[data-apply]').click()
        expect(editor).not_to_have_value('')
        assert page.evaluate("sessionStorage.getItem('edu-lesson-draft-v1-worksheet')") == guest
        assert page.evaluate("localStorage.getItem('test-guest-curriculum-preference')") == 'guest-value'
        page.evaluate("changeMode('guest')")
        expect(editor).to_have_value('')
        page.evaluate("window.dispatchEvent(new Event('pagehide'))")
        assert page.evaluate("sessionStorage.getItem('edu-signed-in-local-scope-v1')") is None
        assert page.evaluate("sessionStorage.getItem('edu-lesson-draft-v1-worksheet')") == guest
        page.evaluate("changeMode('local')")
        expect(editor).to_have_value('')
        editor.fill('水')
        page.evaluate("changeMode('child')")
        expect(editor).to_have_value('')
        assert page.evaluate("sessionStorage.getItem('edu-signed-in-local-scope-v1')") is None


def check_pages(browser, base, directory):
    identity = {'owner':'o', 'session':'s', 'family':'f', 'child':'a', 'expires':4102444800}
    for mode in ('plain', 'guest', 'local', 'family', 'invalid', 'cached', 'cachedwrite', 'offlinechild', 'expired', 'missing', 'mismatch'):
        with browser.new_context(service_workers='block') as ctx:
            restrict_to_loopback(ctx, base)
            ctx.route('**/lesson-catalog.js', lambda route: route.fulfill(content_type='text/javascript', body=fixture_catalog(directory)))
            if mode != 'plain':
                ctx.add_init_script(f'''(() => {{
                  const mode = {__import__('json').dumps(mode)}, identity = {__import__('json').dumps(identity)};
                  if (mode === 'expired') identity.expires = 1;
                  if (['family','invalid','offlinechild','expired','missing','mismatch'].includes(mode)) sessionStorage.setItem('edu-family-scope-v1', JSON.stringify(identity));
                  if (mode === 'cached') localStorage.setItem('sb-test-auth-token', 'cached-session');
                  if (mode === 'cachedwrite') localStorage.setItem('write-practice-auth:test', 'cached-session');
                  const active = ['family','invalid','offlinechild','expired','missing','mismatch'].includes(mode);
                  window.EduFamilyLearning = {{active:()=>active, selection:()=>active ? identity : null,
                    ready:Promise.resolve(), store:{{curriculumPreference:()=>null}}}};
                  window.EduFamilySync = {{getState:()=>({{authenticated:mode === 'local' || (active && !['invalid','missing'].includes(mode)),enabled:active,activeChild:['invalid','mismatch'].includes(mode) ? 'b':'a', configured:true,phase:mode === 'offlinechild'?'unavailable':active || mode === 'local'?'ready':'guest'}})}};
                }})()''')
            page = ctx.new_page()
            for target, path, editor in [('worksheet','/tools/chinese-worksheet/','#zh-input'),('exam','/tools/chinese-exam/','#words')]:
                page.goto(base + path)
                page.locator('[data-source=textbook]').click()
                picker = page.locator('.lesson-picker')
                expect(picker.locator('[data-field=publisher]')).to_be_visible()
                picker.locator('[data-field=publisher]').select_option('康軒')
                picker.locator('[data-list] input[value="1"]').check()
                picker.locator('[data-apply]').click()
                if mode in ('invalid', 'cached', 'cachedwrite', 'offlinechild', 'expired', 'missing', 'mismatch'):
                    expect(picker.locator('[data-result]')).to_contain_text('無法確認')
                    assert not page.locator(editor).input_value()
                else:
                    expect(page.locator(editor)).not_to_have_value('')
                    if mode == 'local':
                        expect(picker.locator('[data-result]')).to_contain_text('已登入本機練習模式')
                        expect(page.locator('.zh-source-status' if target == 'worksheet' else '#status')).to_contain_text('已登入本機練習模式')
                        page.locator('#zh-generate' if target == 'worksheet' else '#generate').click()
                        expect(page.locator('.zh-page-frame' if target == 'worksheet' else '#pages .question').first).to_be_visible()
            for target, path, editor in [('worksheet','/tools/chinese-worksheet/','#zh-input'),('exam','/tools/chinese-exam/','#words')]:
                page.goto(base + '/workbench/#curriculum-management')
                picker = page.locator('#curriculum-manager')
                picker.locator('[data-field=publisher]').select_option('康軒')
                picker.locator('[data-list] input[value="1"]').check()
                picker.locator(f'[data-apply={target}]').click()
                if mode in ('invalid', 'cached', 'cachedwrite', 'offlinechild', 'expired', 'missing', 'mismatch'):
                    expect(picker.locator('[data-result]')).to_contain_text('\u7121\u6cd5\u78ba\u8a8d')
                    assert '/workbench/' in page.url
                    assert page.evaluate("sessionStorage.getItem('edu-lesson-tool-transfer-v1')") is None
                else:
                    expect(page).to_have_url(base + path)
                    expect(page.locator(editor)).not_to_have_value('')
                    if mode == 'local':
                        expect(page.locator('.zh-source-status' if target == 'worksheet' else '#status')).to_contain_text('已登入本機練習模式')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('directory', type=Path)
    parser.add_argument('channel', nargs='?', default='chrome')
    args = parser.parse_args()
    with loopback(args.directory.resolve()) as base, sync_playwright() as pw:
        browser = pw.chromium.launch(channel=args.channel)
        try:
            check(browser, base, args.directory.resolve())
            check_pending_child(browser, base, args.directory.resolve(), False)
            check_pending_child(browser, base, args.directory.resolve(), True)
            check_local_isolation(browser, base, args.directory.resolve())
            check_pages(browser, base, args.directory.resolve())
        finally:
            browser.close()


