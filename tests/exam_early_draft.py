"""Exercise exam and worksheet edits while the draft receiver request is held."""
import sys
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from lesson_handoff_link import CATALOG, EXAM, FIXTURE_IDENTITY, WORKSHEET, catalog_source, context, loopback

RECEIVER = '**/lesson-receiver.js'
INSTRUMENTED_RECEIVER = """import {lessonDraft as createDraft} from '/lesson-receiver.js?original';
export {receiveLesson, reportInterruptedLesson} from '/lesson-receiver.js?original';
export function lessonDraft(target, options) {
  const {load} = options;
  options.load = (...args) => {
    const loaded = load(...args);
    if (loaded) window.restoredDraft = true;
    return loaded;
  };
  const draft = createDraft(target, options);
  const finish = draft.finishInitialization;
  draft.finishInitialization = () => { finish(); window.draftInitialized = true; };
  return draft;
}
"""


def begin(page, url, *, reload=False, visible=True):
    held = []

    def handler(route):
        if held:
            route.fallback()
        else:
            held.append(route)
            page.evaluate('window.receiverHeld = true')

    page.route(RECEIVER, handler)
    with page.expect_request(RECEIVER):
        if reload:
            page.reload(wait_until='domcontentloaded')
        else:
            page.goto(url, wait_until='domcontentloaded')
    if visible:
        page.wait_for_function('() => document.documentElement.classList.contains("private-visible")')
    page.wait_for_function('() => window.receiverHeld')
    assert len(held) == 1 and not page.evaluate('window.draftInitialized')
    return held[0]


def finish(route, page):
    route.fulfill(content_type='text/javascript', body=INSTRUMENTED_RECEIVER)
    page.wait_for_function('() => window.draftInitialized')


def exercise(browser, base, source, path, selector, target):
    url = base + path
    key = 'edu-lesson-draft-v1-' + target
    with context(browser, base, source) as session:
        session.route(RECEIVER, lambda route: route.fulfill(
            content_type='text/javascript', body=INSTRUMENTED_RECEIVER))
        page = session.new_page()
        field = page.locator(selector)
        route = begin(page, url)
        assert page.evaluate('key => sessionStorage.getItem(key)', key) is None
        field.fill('草稿')
        if target == 'exam':
            page.locator('#type').select_option('mixed')
        saved_early = page.evaluate('key => JSON.parse(sessionStorage.getItem(key))?.data.edited', key)
        # Leave before the receiver can finish. A same-tab reload must restore the edit.
        route.abort()
        assert saved_early, 'The edit must be stored while the receiver is still held'
        page.reload()
        page.wait_for_function('() => window.draftInitialized')
        assert page.evaluate('window.restoredDraft')
        expect(field).to_have_value('草稿')
        if target == 'exam':
            expect(page.locator('#type')).to_have_value('mixed')

        route = begin(page, url, reload=True)
        # Clear even if the browser has restored the textarea's own form state.
        field.evaluate("el => { el.value = ''; el.dispatchEvent(new Event('input', {bubbles:true})); }")
        route.abort()
        page.reload()
        page.wait_for_function('() => window.draftInitialized')
        expect(field).to_have_value('')
        assert page.evaluate('key => JSON.parse(sessionStorage.getItem(key)).data.cleared', key)

        route = begin(page, url, reload=True)
        field.evaluate("el => { el.value = '新草稿'; el.dispatchEvent(new Event('input', {bubbles:true})); }")
        finish(route, page)
        expect(field).to_have_value('新草稿')
        page.reload()
        page.wait_for_function('() => window.draftInitialized')
        expect(field).to_have_value('新草稿')
        if target == 'worksheet':
            existing = page.evaluate('key => sessionStorage.getItem(key)', key)
            page.goto(url + '?example=wood')
            page.wait_for_function('() => window.draftInitialized')
            expect(field).to_have_value('木')
            assert page.evaluate('key => sessionStorage.getItem(key)', key) == existing

    with context(browser, base, source) as session:
        session.route(RECEIVER, lambda route: route.fulfill(
            content_type='text/javascript', body=INSTRUMENTED_RECEIVER))
        page = session.new_page()
        page.add_init_script(f"""({FIXTURE_IDENTITY})();
          useFixtureIdentity('child', sessionStorage.getItem('fixture-child') || 'synthetic-child-a');
        """)
        field = page.locator(selector)
        route = begin(page, url)
        field.fill('甲的草稿')
        original = page.evaluate('key => JSON.parse(sessionStorage.getItem(key))', key)
        assert original['scope'].endswith('"synthetic-child-a"]')
        page.evaluate("""() => {
          sessionStorage.setItem('fixture-child', 'synthetic-child-b');
          useFixtureIdentity('child', 'synthetic-child-b');
        }""")
        finish(route, page)
        expect(field).to_have_value('')
        remaining = page.evaluate('key => JSON.parse(sessionStorage.getItem(key))', key)
        assert remaining is None or remaining == original
        page.reload()
        page.wait_for_function('() => window.draftInitialized')
        expect(field).to_have_value('')

    with context(browser, base, source) as session:
        page = session.new_page()
        page.add_init_script(f"""({FIXTURE_IDENTITY})();
          useFixtureIdentity('child', 'synthetic-child-a');
        """)
        field = page.locator(selector)
        route = begin(page, url)
        page.evaluate("useFixtureIdentity('refresh', 'synthetic-child-a')")
        field.evaluate("el => { el.value = '驗證後保存'; el.dispatchEvent(new Event('input', {bubbles:true})); }")
        assert page.evaluate('key => sessionStorage.getItem(key)', key) is None
        page.evaluate("useFixtureIdentity('child', 'synthetic-child-a')")
        finish(route, page)
        expect(field).to_have_value('驗證後保存')
        saved = page.evaluate('key => JSON.parse(sessionStorage.getItem(key)).data.content', key)
        assert (saved['words'] if target == 'exam' else saved['recipe']['text']) == '驗證後保存'

    with context(browser, base, source) as session:
        page = session.new_page()
        page.add_init_script(f"""({FIXTURE_IDENTITY})();
          useFixtureIdentity('child', 'synthetic-child-a');
          const identify = EduFamilySync.getToolIdentity;
          EduFamilySync.getToolIdentity = () => ({{status:'initializing'}});
          window.verifyOtherChild = () => {{
            EduFamilySync.getToolIdentity = identify;
            useFixtureIdentity('child', 'synthetic-child-b');
          }};
        """)
        field = page.locator(selector)
        route = begin(page, url, visible=False)
        field.evaluate("el => { el.value = '未確認的草稿'; el.dispatchEvent(new Event('input', {bubbles:true})); }")
        assert page.evaluate('key => sessionStorage.getItem(key)', key) is None
        page.evaluate('verifyOtherChild()')
        finish(route, page)
        expect(field).to_have_value('')
        page.evaluate("dispatchEvent(new Event('pagehide'))")
        assert page.evaluate('key => sessionStorage.getItem(key)', key) is None


def main():
    site = Path(sys.argv[1]).resolve()
    channel = sys.argv[2] if len(sys.argv) > 2 else 'chromium'
    source = catalog_source(site, CATALOG)
    with loopback(site) as base, sync_playwright() as playwright:
        browser = playwright.chromium.launch(**({'channel': channel} if channel != 'chromium' else {}))
        exercise(browser, base, source, EXAM, '#words', 'exam')
        exercise(browser, base, source, WORKSHEET, '#zh-input', 'worksheet')
        browser.close()
    print('PASS early exam and worksheet drafts, clear, initialization, and child isolation')


if __name__ == '__main__':
    main()
