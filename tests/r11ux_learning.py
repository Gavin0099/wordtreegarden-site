"""Local learning-cycle browser checks; all data is synthetic."""
import argparse, json, re, threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

class Quiet(SimpleHTTPRequestHandler):

    def log_message(self, *args):
        pass

def check_materials(page, base, zh, en):
    page.goto(base + '/workbench/')
    for subject in ('chinese', 'english', 'reading'):
        expect(page.locator(f'[data-subject="{subject}"]')).to_contain_text('尚未保留')
    page.evaluate('(v) => {localStorage.setItem("edu-week-v1-zh",JSON.stringify(v.zh));localStorage.setItem("edu-week-v1-en",JSON.stringify(v.en));}', {'zh': zh, 'en': en})
    page.reload()
    page.locator('[data-practice="zh"] [data-practice-item]').first.check()
    page.wait_for_function('() => (JSON.parse(localStorage.getItem("edu-week-v2")) || {})?.subjects?.zh?.review?.length === 1')
    page.locator('[data-practice="en"] [data-practice-item]').first.check()
    page.wait_for_function('() => (JSON.parse(localStorage.getItem("edu-week-v2")) || {})?.subjects?.en?.review?.length === 1')
    page.goto(base + '/tools/chinese-exam/')
    page.locator('.import-week').click()
    assert page.locator('#words').input_value().startswith('行 ㄒㄧㄥˊ')
    page.goto(base + '/tools/chinese-worksheet/?practice=review')
    expect(page.locator('#zh-input')).to_have_value('行')
    page.goto(base + '/tools/english-dictation/?practice=review')
    expect(page.locator('#dictation-input')).to_have_value('school bus | bus')
    stored = page.evaluate('() => JSON.parse(localStorage.getItem("edu-week-v2"))')
    assert stored['subjects']['zh']['recipe'] == zh
    assert stored['subjects']['en']['recipe'] == en
    page.goto(base + '/tools/english-spelling/?resume=1')
    expect(page.locator('#dictation-input')).to_have_value('school bus | bus\nsun | sun')
    page.goto(base + '/tools/chinese-worksheet/?resume=1')
    expect(page.locator('#zh-input')).to_have_value('行水')
    expect(page.locator('.zh-reading-list input').first).to_have_value('ㄒㄧㄥˊ')

def check_reading(page, base):
    page.goto(base + '/reading/')
    page.locator('#story-next').click()
    page.locator('#story-questions').click()
    page.locator('#question-1 input').nth(1).check()
    page.locator('#question-1 [data-check]').click()
    page.locator('.reading-local-progress summary').click()
    page.locator('[data-save]').last.click()
    saved = page.evaluate("() => JSON.parse(localStorage.getItem('edu-reading-progress-v1-bookshelf'))")
    legacy = page.evaluate("""() => {
        const entry = JSON.parse(localStorage.getItem('edu-reading-progress-v1-bookshelf'));
        delete entry.contentId;
        entry.fingerprint = JSON.stringify([bookshelfLesson.title, bookshelfLesson.passages,
            bookshelfLesson.questions.map(q => [q.q, q.options, q.correct])]);
        return entry;
    }""")
    page.evaluate("value => localStorage.setItem('edu-reading-progress-v1-bookshelf', JSON.stringify(value))", legacy)
    other = page.context.new_page()
    other.goto(base + '/workbench/')
    expect(other.locator('[data-reading] a')).to_have_count(1)
    page.evaluate("value => localStorage.setItem('edu-reading-progress-v1-bookshelf', JSON.stringify(value))", saved)
    expect(other.locator('[data-reading] a')).to_have_count(1)
    page.evaluate("() => localStorage.setItem('edu-reading-progress-v1-bookshelf', 'invalid')")
    expect(other.locator('[data-reading] a')).to_have_count(0)
    expect(other.locator('[data-reading] button')).to_have_count(1)
    page.evaluate("value => localStorage.setItem('edu-reading-progress-v1-bookshelf', JSON.stringify(value))", saved)
    expect(other.locator('[data-reading] a')).to_have_count(1)
    other.close()
    assert 'contentId' in saved and 'fingerprint' not in saved
    page.reload()
    expect(page.locator('.reading-local-progress [data-resume]')).to_be_visible()
    page.goto(base + '/workbench/')
    expect(page.locator('[data-reading] a')).to_have_count(1)
    page.locator('[data-reading] a').click()
    page.locator('.reading-local-progress [data-resume]').click()
    assert page.locator('#reading-app').get_attribute('data-stage') == 'questions'
    assert page.locator('#question-1 input').nth(1).is_checked()
    page.locator('.reading-local-progress summary').click()
    page.locator('.reading-local-progress [data-clear]').click()
    assert page.evaluate("localStorage.getItem('edu-reading-progress-v1-bookshelf')") is None
    page.evaluate("localStorage.setItem('edu-reading-progress-v1-bookshelf','invalid')")
    page.reload()
    expect(page.locator('.reading-local-progress [role=status]')).to_contain_text('無法讀取')
    page.goto(base + '/workbench/')
    expect(page.locator('[data-reading] a')).to_have_count(0)
    expect(page.locator('[data-reading] button')).to_have_count(1)
    page.locator('[data-reading] button').click()
    page.evaluate("() => localStorage.setItem('edu-reading-progress-v1-removed-lesson', '{}')")
    page.reload()
    expect(page.locator('[data-reading]')).to_contain_text('尚未保留閱讀進度')
    expect(page.locator('[data-reading] a')).to_have_count(0)
    expect(page.locator('[data-reading] button')).to_have_count(0)
    assert page.evaluate("localStorage.getItem('edu-reading-progress-v1-removed-lesson')") == '{}'

def check_storage_boundaries(browser, base):
    independent = browser.new_context()
    fresh = independent.new_page()
    fresh.goto(base + '/workbench/')
    expect(fresh.locator('[data-reading] a')).to_have_count(0)
    assert fresh.evaluate('localStorage.length') == 0
    independent.close()
    unavailable = browser.new_context()
    unavailable.add_init_script("Object.defineProperty(window, 'localStorage', {get() { throw new Error('blocked'); }});")
    blocked = unavailable.new_page()
    blocked.goto(base + '/reading/')
    expect(blocked.locator('#story-next')).to_be_visible()
    expect(blocked.locator('.reading-local-progress [role=status]')).to_contain_text('無法讀取')
    unavailable.close()


def check_family_loading(browser, base, zh, en):
    context = browser.new_context()
    context.add_init_script("""(() => {
      window.fakeFamily = {phase:'loading', selected:true, authenticated:true, broken:true, child:'child-a'};
      const selectionKey = 'edu-family-scope-v1';
      const selection = () => JSON.parse(sessionStorage.getItem(selectionKey));
      window.updateFakeFamily = (changes, event = 'edu-week-changed') => {
        Object.assign(fakeFamily, changes);
        if (fakeFamily.authenticated && fakeFamily.selected) {
          sessionStorage.setItem(selectionKey, JSON.stringify({
            owner:'fixture-owner', session:'fixture-session', family:'fixture-family',
            child:fakeFamily.child, expires:Math.floor(Date.now() / 1000) + 3600
          }));
        } else sessionStorage.removeItem(selectionKey);
        window.dispatchEvent(new Event(event));
      };
      const bridge = window.EduFamilyLearning = {active:() => !!selection(), selection, store:{
        subjects:() => {
          if (fakeFamily.broken) throw Error('temporarily unavailable');
          return {zh:{recipe:ZH,auto:false},en:{recipe:EN,auto:false}};
        }, curriculumPreference:() => null, readings:() => ({})}};
      window.EduFamilySync = {getState:() => ({configured:true, authenticated:fakeFamily.authenticated,
        enabled:fakeFamily.selected, phase:fakeFamily.authenticated ? fakeFamily.phase : 'guest', activeChild:fakeFamily.child,
        counts:{chinese:2,english:2,reading:0,review:0}, children:[]}),
        getToolIdentity:() => fakeFamily.authenticated ? {
          status:'valid', account:'fixture-owner', session:'fixture-session', expires:Date.now()/1000+3600,
          child:fakeFamily.selected ? {family:'fixture-family', child:fakeFamily.child} : null
        } : {status:'guest'}};
      updateFakeFamily({});
      bridge.ready = import('/lesson-transfer.js').then(({readToolScope}) => {
        bridge.readToolScope = readToolScope;
        window.dispatchEvent(new Event('edu-week-changed'));
      });
    })();""".replace('ZH', json.dumps(zh, ensure_ascii=False)).replace('EN', json.dumps(en, ensure_ascii=False)))
    page = context.new_page()
    page.goto(base + '/workbench/')
    status = page.locator('#week-home [data-status]')
    expect(status).to_have_text('正在讀取所選孩子的教材…')
    expect(page.locator('#week-home [data-source]')).to_have_text('從這個孩子已保留的教材接著練習。')
    page.evaluate("""() => {updateFakeFamily({phase:'error'});}""")
    expect(status).to_have_text('無法讀取保留教材；仍可建立新練習。')
    page.evaluate("""() => {updateFakeFamily({phase:'ready', broken:false});}""")
    expect(status).to_have_text('')
    expect(page.get_by_role('link', name=re.compile('接續國語'))).to_be_visible()
    expect(page.get_by_role('link', name=re.compile('接續英文'))).to_be_visible()
    page.evaluate("""() => {document.querySelector('#week-home [data-status]').textContent='已清除練習標記。';
      window.dispatchEvent(new Event('edu-week-changed'));}""")
    expect(status).to_have_text('已清除練習標記。')
    page.evaluate("""() => {updateFakeFamily({child:'child-b'});}""")
    expect(status).to_have_text('')
    page.evaluate("""() => {updateFakeFamily({selected:false});}""")
    expect(page.locator('#week-home [data-source]')).to_have_text('目前為已登入本機練習；如需保留本週教材，請至 /account/ 啟用家庭同步並選擇孩子。')
    page.evaluate("""() => {updateFakeFamily({authenticated:false});}""")
    expect(page.locator('#week-home [data-source]')).to_have_text('選擇已保留在這個瀏覽器的教材，繼續製作。')
    page.goto(base + '/reading/')
    expect(page.locator('.privacy')).to_contain_text('所選孩子')
    page.evaluate("""() => {updateFakeFamily({selected:false}, 'edu-reading-changed');}""")
    expect(page.locator('.privacy')).to_contain_text('這個瀏覽器')
    page.evaluate("""() => {updateFakeFamily({selected:true}, 'edu-reading-changed');}""")
    expect(page.locator('.privacy')).to_contain_text('所選孩子')
    expect(page.locator('#reading-progress-controls details > p')).to_contain_text('選定孩子')
    page.evaluate("""() => {updateFakeFamily({selected:false}, 'edu-reading-changed');}""")
    expect(page.locator('.privacy')).to_contain_text('這個瀏覽器')
    context.close()

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--directory', type=Path, required=True)
    parser.add_argument('--channel', choices=('chrome', 'msedge', 'chromium'), default='chrome')
    parser.add_argument('--receipt', type=Path, required=True)
    args = parser.parse_args()
    public = args.directory.resolve()
    if args.receipt.resolve().is_relative_to(public):
        parser.error('receipt must be outside the public directory')
    zh = {'text': '行水', 'largeStrokes': False, 'readings': [{'char': '行', 'zhuyin': 'ㄒㄧㄥˊ'}, {'char': '水', 'zhuyin': 'ㄕㄨㄟˇ'}]}
    en = {'version': 1, 'materials': [{'word': 'school bus', 'hint': 'bus'}, {'word': 'sun', 'hint': 'sun'}], 'order': [0, 1], 'seed': 42, 'shuffled': False, 'count': 2}
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=args.directory.resolve())) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            base = 'http://127.0.0.1:' + str(server.server_port)
            with sync_playwright() as p:
                browser = p.chromium.launch(channel=None if args.channel == 'chromium' else args.channel)
                ctx = browser.new_context()
                page = ctx.new_page()
                page.on('dialog', lambda d: d.accept())
                check_materials(page, base, zh, en)
                check_reading(page, base)
                check_storage_boundaries(browser, base)
                check_family_loading(browser, base, zh, en)
                ctx.close()
                browser.close()
        finally:
            server.shutdown()
            thread.join()
    args.receipt.parent.mkdir(parents=True, exist_ok=True)
    args.receipt.write_text(json.dumps({'status': 'passed', 'channel': args.channel, 'checks': ['legacy recipes', 'marked Chinese and English retry', 'Chinese exam mapping', 'reading save resume clear', 'invalid or removed reading data', 'independent empty browser context', 'unavailable storage', 'family loading recovery and source isolation']}, indent=2) + '\n', encoding='utf-8')
    print('Learning cycle passed.')
if __name__ == '__main__':
    main()
