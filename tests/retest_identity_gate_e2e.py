import sys
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright, expect


INIT = """(() => {
  window.printCalls = 0; window.print = () => window.printCalls++;
  const selection = () => { try { return JSON.parse(sessionStorage.getItem('edu-family-scope-v1')); } catch { return null; } };
  window.EduFamilyLearning = {selection, active:() => !!selection(), ready:Promise.resolve(),
    store:{subjects:() => ({zh:null,en:null}), curriculumPreference:() => { if (!selection() || sessionStorage.getItem('test-verified') !== 'yes') throw Error('unverified'); return null; }, saveCurriculumPreference:async()=>{}}};
  window.EduFamilySync = {getState:() => ({authenticated: sessionStorage.getItem('test-verified') === 'yes', enabled:!!selection(), activeChild:selection()?.child, phase:'ready'})};
  window.__failStorage = null;
  const realGet = Object.getOwnPropertyDescriptor(window, 'localStorage').get;
  Object.defineProperty(window, 'localStorage', {configurable:true, get() { if (window.__failStorage === 'access') throw new DOMException('denied', 'SecurityError'); return realGet.call(window); }});
  const realSet = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) { if (window.__failStorage === 'quota' && String(k).startsWith('edu-retest-bank-v1:')) throw new DOMException('full', 'QuotaExceededError'); return realSet.call(this, k, v); };
})()"""


def identity(page, owner='owner-a', child='child-a'):
    page.evaluate("""([owner, child]) => { sessionStorage.setItem('test-verified','yes');
      sessionStorage.setItem('edu-family-scope-v1', JSON.stringify({owner,session:'session',family:'family',child,expires:Date.now()/1000+3600}));
      dispatchEvent(new Event('edu-family-sync-changed')); }""", [owner, child])


def expire(page):
    page.evaluate("""() => { const x=JSON.parse(sessionStorage.getItem('edu-family-scope-v1')); x.expires=Date.now()/1000-1; sessionStorage.setItem('edu-family-scope-v1',JSON.stringify(x)); }""")


def prepare(page):
    identity(page)
    page.locator('[data-source="custom"]').click()
    page.locator('#words').fill('蘋果 ㄆㄧㄥˊ ㄍㄨㄛˇ')
    page.locator('#generate').click()
    expect(page.locator('#print')).to_be_enabled()
    page.locator('#answers').click()
    page.locator('#retest-panel input[type=checkbox]').first.check()
    page.locator('#retest-save-only').click()
    page.locator('[data-source="review"]').click()
    expect(page.locator('#retest-bank-panel')).to_be_visible()


def cleared(page):
    assert page.locator('#words').input_value() == ''
    assert page.locator('#pages .sheet').count() == 0
    assert page.locator('#print').is_disabled()
    assert page.evaluate('window.printCalls') == 0


def banks(page):
    return page.evaluate("""() => Object.fromEntries(Object.keys(localStorage)
      .filter(k => k.startsWith('edu-retest-bank-v1:'))
      .map(k => [k, JSON.parse(localStorage.getItem(k))]))""")


def verify_other_partition(page, before):
    assert len(before) == 1
    a_key, a_items = next(iter(before.items()))
    assert a_items
    page.locator('[data-source="custom"]').click()
    page.locator('#words').fill('月亮 ㄩㄝˋ ㄌㄧㄤˋ')
    page.locator('#generate').click()
    page.locator('#answers').click()
    page.locator('#retest-panel input[type=checkbox]').first.check()
    page.locator('#retest-save-only').click()
    after = banks(page)
    assert after[a_key] == a_items
    others = [items for key, items in after.items() if key != a_key]
    assert len(others) == 1 and any(item['word'] == '月亮' for item in others[0])
    assert not ({item['id'] for item in a_items} & {item['id'] for item in others[0]})


def s01_silent_expiry_clears_exam(page):
    prepare(page)
    page.locator('#retest-bank-generate').click()
    assert page.locator('#pages .sheet').count() > 0
    expire(page)
    expect(page.locator('#print')).to_be_disabled(timeout=8000)
    cleared(page)


def s02_silent_expiry_blocks_print(page):
    prepare(page)
    page.locator('#retest-bank-generate').click()
    expect(page.locator('#print')).to_be_enabled()
    expire(page)
    page.locator('#print').evaluate('el => el.click()')
    cleared(page)


def s03_silent_expiry_blocks_generation(page):
    prepare(page)
    expire(page)
    page.locator('#retest-bank-generate').evaluate('el => el.click()')
    cleared(page)
    # Words typed before the silent expiry must not become an exam afterwards.
    identity(page)
    page.locator('[data-source="custom"]').click()
    page.locator('#words').fill('蘋果 ㄆㄧㄥˊ ㄍㄨㄛˇ')
    expire(page)
    page.locator('#generate').evaluate('el => el.click()')
    cleared(page)


def s04_expiry_reload_does_not_restore(page):
    prepare(page)
    page.locator('[data-exam-mode="context"]').click()
    page.locator('#ctx-article').fill('這是舊孩子的文章草稿。')
    page.locator('#ctx-targets-input').fill('舊孩子')
    page.wait_for_timeout(1000)
    assert page.evaluate("Object.keys(sessionStorage).some(k => k.startsWith('edu-context-exam-draft-v1'))")
    expire(page)
    page.reload()
    expect(page.locator('#print')).to_be_disabled()
    cleared(page)
    assert page.locator('#ctx-article').input_value() == ''
    assert page.locator('#ctx-targets-input').input_value() == ''
    assert not page.evaluate("Object.keys(sessionStorage).some(k => k.startsWith('edu-context-exam-draft-v1'))")


def s06_child_switch_isolates(page):
    prepare(page)
    before = banks(page)
    identity(page, child='child-b')
    cleared(page)
    page.locator('[data-source="custom"]').click()
    page.locator('[data-source="review"]').click()
    expect(page.locator('#retest-bank-panel')).to_be_hidden()
    verify_other_partition(page, before)


def s07_owner_switch_isolates(page):
    prepare(page)
    before = banks(page)
    identity(page, owner='owner-b')
    cleared(page)
    page.locator('[data-source="custom"]').click()
    page.locator('[data-source="review"]').click()
    expect(page.locator('#retest-bank-panel')).to_be_hidden()
    verify_other_partition(page, before)


def s10_context_mixed_retest(page):
    identity(page)
    page.locator('[data-exam-mode="context"]').click()
    page.locator('#ctx-sample').select_option('0')
    page.locator('#ctx-mode').select_option('mixed')
    page.locator('#ctx-generate').click()
    expect(page.locator('#print')).to_be_enabled()
    page.locator('#answers').click()
    page.locator('#retest-panel input[type=checkbox]').first.check()
    page.locator('#retest-generate').click()
    expect(page.locator('#type')).to_have_value('mixed')
    page.locator('[data-exam-mode="context"]').click()
    expect(page.locator('#ctx-mode')).to_have_value('mixed')


def s09_same_exam_recorded_once(page):
    identity(page)
    page.locator('[data-source="custom"]').click()
    page.locator('#words').fill('太陽 ㄊㄞˋ ㄧㄤˊ')
    page.locator('#generate').click()
    page.locator('#answers').click()
    page.locator('#retest-panel input[type=checkbox]').first.check()
    for _ in range(10):
        page.locator('#retest-save-only').click()
    assert next(iter(banks(page).values()))[0]['missCount'] == 1
    page.locator('#retest-generate').click()
    assert next(iter(banks(page).values()))[0]['missCount'] == 1


def logout(page):
    # Reproduces the browser-state effects of EduFamilySync.signOut()
    # (edu-hub/chinese-account/family-sync.mjs:708-763): the auth record is removed so the
    # state turns unauthenticated, the family scope selection disappears and the
    # "edu-family-sync-changed" event fires. The real flow then calls clearDocument()
    # (family-sync.mjs:370-376), which hides <main> and navigates tool pages to /account/;
    # that needs the cloud client, so the test performs the navigation itself afterwards.
    page.evaluate("""() => { sessionStorage.removeItem('edu-family-scope-v1'); sessionStorage.removeItem('test-verified');
      dispatchEvent(new Event('edu-family-sync-changed')); }""")


def grade_one(page, line):
    page.locator('[data-source="custom"]').click()
    page.locator('#words').fill(line)
    page.locator('#generate').click()
    expect(page.locator('#print')).to_be_enabled()
    page.locator('#answers').click()
    page.locator('#retest-panel input[type=checkbox]').first.check()


def s05_real_logout_clears(page):
    # Child scope: logout clears the editor and the guest sees nothing of the child.
    prepare(page)
    page.locator('[data-source="custom"]').click()
    page.locator('#words').fill('蘋果 ㄆㄧㄥˊ ㄍㄨㄛˇ')
    page.locator('#generate').click()
    expect(page.locator('#print')).to_be_enabled()
    logout(page)
    cleared(page)
    expect(page.locator('#retest-bank-panel')).to_be_hidden()
    page.goto(page.url.split('/tools/')[0] + '/account/')
    page.goto(page.url.split('/account/')[0] + '/tools/chinese-exam/')
    cleared(page)
    page.locator('[data-source="review"]').click()
    expect(page.locator('#retest-bank-panel')).to_be_hidden()
    assert page.locator('#words').input_value() == ''
    # Signed-in local scope: logout removes that tab's retest partition.
    page.evaluate("() => { sessionStorage.setItem('test-verified','yes'); dispatchEvent(new Event('edu-family-sync-changed')); }")
    page.wait_for_timeout(300)
    grade_one(page, '月亮 ㄩㄝˋ ㄌㄧㄤˋ')
    page.locator('#retest-save-only').click()
    local_keys = [k for k in banks(page) if ':signed-in-local:' in k]
    assert len(local_keys) == 1, banks(page)
    logout(page)
    page.wait_for_function("k => localStorage.getItem(k) === null", arg=local_keys[0], timeout=8000)
    expect(page.locator('#retest-panel')).to_be_hidden(timeout=8000)


def s08_logout_during_async_review(page):
    prepare(page)
    page.locator('[data-source="custom"]').click()
    page.evaluate("() => { window.EduFamilyLearning.ready = new Promise(r => { window.__release = r; }); }")
    page.locator('[data-source="review"]').click()
    logout(page)
    page.evaluate("() => window.__release()")
    page.wait_for_timeout(500)
    expect(page.locator('#retest-bank-panel')).to_be_hidden()
    cleared(page)
    assert '蘋果' not in page.locator('#retest-bank-panel').inner_text()


def s09b_retest_clicked_ten_times(page):
    identity(page)
    grade_one(page, '星星 ㄒㄧㄥ ㄒㄧㄥ')
    button = page.locator('#retest-generate').element_handle()
    for _ in range(10):
        button.evaluate('el => el.click()')
    bank = next(iter(banks(page).values()))
    assert [x['missCount'] for x in bank if x['word'] == '星星'] == [1], bank
    assert page.locator('#pages .sheet').count() > 0


TEN = ('一二三四五六七八九十', ['ㄧ', 'ㄦˋ', 'ㄙㄢ', 'ㄙˋ', 'ㄨˇ', 'ㄌㄧㄡˋ', 'ㄑㄧ', 'ㄅㄚ', 'ㄐㄧㄡˇ', 'ㄕˊ'])


def s11_word_length_contract(page):
    identity(page)
    # 10 characters: a word exam is produced and the grading item can be checked.
    grade_one(page, TEN[0] + ' ' + ' '.join(TEN[1]))
    assert page.locator('#retest-panel input[type=checkbox]').first.is_enabled()
    # 11 characters in the word editor are rejected before any exam exists.
    page.locator('#words').fill(TEN[0] + '百 ' + ' '.join(TEN[1] + ['ㄅㄞˇ']))
    page.locator('#generate').click()
    assert page.locator('#pages .sheet').count() == 0
    assert page.locator('#print').is_disabled()
    # Context exams accept longer targets, so 11/12-character items can already sit in a bank.
    key = page.evaluate("""() => Object.keys(localStorage).find(k => k.startsWith('edu-retest-bank-v1:child:'))""") or \
        'edu-retest-bank-v1:child:' + __import__('json').dumps(['owner-a', 'family', 'child-a'], separators=(',', ':'))
    long11 = {'id': 'L11', 'word': TEN[0] + '百', 'readings': TEN[1] + ['ㄅㄞˇ'], 'lessonLabel': '', 'lessonLabels': [], 'missCount': 2, 'mastered': False, 'updatedAt': ''}
    long12 = {**long11, 'id': 'L12', 'word': TEN[0] + '百千', 'readings': TEN[1] + ['ㄅㄞˇ', 'ㄑㄧㄢ']}
    ok10 = {**long11, 'id': 'OK10', 'word': TEN[0], 'readings': TEN[1]}
    page.evaluate("([k, v]) => localStorage.setItem(k, JSON.stringify(v))", [key, [long11, long12, ok10]])
    page.locator('[data-source="custom"]').click()
    page.locator('[data-source="review"]').click()
    rows = page.locator('#retest-bank-panel .retest-bank-row')
    expect(rows).to_have_count(3)
    boxes = page.locator('#retest-bank-panel .retest-item input[type=checkbox]')
    assert [boxes.nth(i).is_disabled() for i in range(3)] == [True, True, False]
    assert [boxes.nth(i).is_checked() for i in range(3)] == [False, False, True]
    expect(rows.nth(0)).to_contain_text('不符合字詞考卷規格')
    expect(page.locator('#retest-bank-generate')).to_contain_text('1 題')
    rows.nth(0).locator('[data-retest-master]').click()
    saved = page.evaluate("k => JSON.parse(localStorage.getItem(k))", key)
    assert [x['id'] for x in saved] == ['L11', 'L12', 'OK10'], saved
    assert [x['mastered'] for x in saved] == [True, False, False], saved


def s12_storage_failures(page):
    identity(page)
    # Write quota: no success message, nothing stored.
    grade_one(page, '小狗 ㄒㄧㄠˇ ㄍㄡˇ')
    page.evaluate("() => { window.__failStorage = 'quota'; }")
    page.locator('#retest-save-only').click()
    expect(page.locator('#status')).to_contain_text('未能儲存')
    assert '已將' not in page.locator('#status').inner_text()
    assert banks(page) == {}
    # Storage access denied: same visible failure.
    page.evaluate("() => { window.__failStorage = 'access'; }")
    page.locator('#retest-save-only').click()
    expect(page.locator('#status')).to_contain_text('未能儲存')
    page.evaluate("() => { window.__failStorage = null; }")
    # Corrupt bank JSON: visible read error, saving refuses and keeps the original bytes.
    key = 'edu-retest-bank-v1:child:' + __import__('json').dumps(['owner-a', 'family', 'child-a'], separators=(',', ':'))
    page.evaluate("k => localStorage.setItem(k, '{corrupt')", key)
    page.locator('#retest-save-only').click()
    expect(page.locator('#status')).to_contain_text('未能儲存')
    page.locator('[data-source="review"]').click()
    expect(page.locator('#status')).to_contain_text('無法讀取錯題本')
    expect(page.locator('#retest-bank-panel')).to_be_hidden()
    assert page.evaluate("k => localStorage.getItem(k)", key) == '{corrupt'


def main():
    root = Path(sys.argv[1]).resolve()
    channel = sys.argv[2] if len(sys.argv) > 2 else 'chromium'
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(root)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel=channel)
            for scenario in [s01_silent_expiry_clears_exam, s02_silent_expiry_blocks_print,
                             s03_silent_expiry_blocks_generation, s04_expiry_reload_does_not_restore,
                             s06_child_switch_isolates, s07_owner_switch_isolates,
                             s05_real_logout_clears, s08_logout_during_async_review,
                             s09_same_exam_recorded_once, s09b_retest_clicked_ten_times,
                             s10_context_mixed_retest, s11_word_length_contract, s12_storage_failures]:
                ctx = browser.new_context(service_workers='block', locale='zh-TW')
                ctx.route('**/account/family-bootstrap.js', lambda route: route.fulfill(content_type='text/javascript', body=''))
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
    print('PASS R12B identity gate 12/12')


if __name__ == '__main__':
    main()
