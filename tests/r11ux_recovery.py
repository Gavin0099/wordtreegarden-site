"""Exercise manual family backup through two isolated browser contexts."""
import argparse
import json
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def open_desk(page, base):
    page.goto(base + '/account/#backup')
    page.locator('.week-backup summary').click()
    expect(page.locator('[data-family-export]')).to_be_visible()
    page.wait_for_function('() => typeof ReadingProgress !== "undefined"')

def upload(page, path):
    page.locator('[data-import]').set_input_files(str(path))

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--directory', type=Path, required=True)
    parser.add_argument('--evidence', type=Path, required=True)
    parser.add_argument('--channel', choices=('chrome', 'msedge', 'chromium'), default='chrome')
    args = parser.parse_args()
    args.evidence.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(args.directory.resolve())))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{server.server_port}'
    checks = []
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel=args.channel)
            source = browser.new_context(accept_downloads=True)
            target = browser.new_context(accept_downloads=True)
            a, b = source.new_page(), target.new_page()
            open_desk(a, base)
            a.evaluate('''() => {
              const zh = text => ({text, readings:Array.from(text, char => ({char, zhuyin:''})), largeStrokes:false});
              localStorage.setItem('edu-week-v2', JSON.stringify({version:2, subjects:{zh:{recipe:zh('山水'),previous:zh('日月'),review:[1],auto:false},en:null}}));
              const lesson = ReadingProgress.lessonFor('bookshelf');
              localStorage.setItem(ReadingProgress.prefix+'bookshelf', JSON.stringify({version:1,contentId:ReadingProgress.identity(lesson),stage:'reading',page:1,active:0,answers:[null,null,null,null],completed:[]}));
            }''')
            a.reload()
            a.locator('.week-backup summary').click()
            a.wait_for_function('() => typeof ReadingProgress !== "undefined"')
            with a.expect_download() as download:
                a.locator('[data-family-export]').click()
            backup = args.evidence / 'synthetic-family.json'
            download.value.save_as(str(backup))
            payload = json.loads(backup.read_text(encoding='utf-8'))
            assert payload['subjects']['zh']['previous']['text'] == '日月'
            assert payload['subjects']['zh']['review'] == [1]
            assert payload['reading']['bookshelf']['page'] == 1
            checks.append('export includes current, previous, review and consented reading progress')
            open_desk(b, base)
            b.evaluate('''() => {const recipe={text:'木', readings:[{char:'木',zhuyin:''}],largeStrokes:false};localStorage.setItem('edu-week-v2',JSON.stringify({version:2,subjects:{zh:{recipe,auto:false},en:null}}))}''')
            before = b.evaluate("localStorage.getItem('edu-week-v2')")
            upload(b, backup)
            expect(b.locator('[data-summary]')).to_contain_text('國語教材')
            b.locator('[data-cancel]').click()
            assert b.evaluate("localStorage.getItem('edu-week-v2')") == before
            checks.append('conflict preview and cancel preserve existing data')
            broken = args.evidence / 'synthetic-broken.json'
            payload['subjects']['zh']['review'] = [99]
            broken.write_text(json.dumps(payload, ensure_ascii=False), encoding='utf-8')
            upload(b, broken)
            expect(b.locator('[data-status]')).to_contain_text('資料未變更')
            assert b.evaluate("localStorage.getItem('edu-week-v2')") == before
            unknown = args.evidence / 'synthetic-unknown.json'
            unknown.write_text('{"format":"unknown","version":1}', encoding='utf-8')
            upload(b, unknown)
            expect(b.locator('[data-status]')).to_contain_text('資料未變更')
            checks.append('invalid and unknown files rejected without writes')
            upload(b, backup)
            b.locator('[data-confirm]').click()
            expect(b.locator('[data-status]')).to_contain_text('已還原家庭本機資料')
            saved = b.evaluate("JSON.parse(localStorage.getItem('edu-week-v2'))")
            assert saved['subjects']['zh']['recipe']['text'] == '山水'
            assert saved['subjects']['zh']['previous']['text'] == '日月'
            assert saved['subjects']['zh']['review'] == [1]
            b.goto(base + '/workbench/')
            expect(b.locator('[data-practice="zh"] [data-practice-item]').nth(1)).to_be_checked()
            expect(b.locator('[data-reading]')).to_contain_text('小書架，站起來了')
            b.goto(base + '/reading/')
            b.on('dialog', lambda dialog: dialog.accept())
            b.locator('.reading-local-progress [data-resume]').click()
            expect(b.locator('.reading-local-progress [role=status]')).to_contain_text('已接續')
            assert b.evaluate("document.querySelector('#reading-app').dataset.stage") == 'reading'
            checks.append('confirmed restore exposes current, previous, review and reading resume')
            b.goto(base + '/account/#backup')
            b.locator('.week-backup summary').click()
            b.wait_for_function('() => typeof ReadingProgress !== "undefined"')
            before_all = b.evaluate("""() => Object.fromEntries(Object.entries(localStorage))""")
            upload(b, backup)
            b.evaluate("""() => {
              const original = Storage.prototype.setItem;
              let failed = false;
              Storage.prototype.setItem = function(key, value) {
                if (!failed && key.startsWith('edu-reading-progress-v1-')) {
                  failed = true;
                  throw new Error('simulated quota failure');
                }
                return original.call(this, key, value);
              };
            }""")
            b.locator('[data-confirm]').click()
            expect(b.locator('[data-status]')).to_contain_text('已恢復原有資料')
            assert b.evaluate("""() => Object.fromEntries(Object.entries(localStorage))""") == before_all
            checks.append('simulated write failure restores original keys')
            b.reload()
            b.locator('.week-backup summary').click()
            legacy = args.evidence / 'synthetic-sharing.json'
            legacy.write_text(json.dumps({'format':'edu-week-backup', 'version':1, 'subjects':{'zh':{'text':'木','largeStrokes':False,'readings':[{'char':'木','zhuyin':''}]}}}, ensure_ascii=False), encoding='utf-8')
            target.set_offline(True)
            upload(b, legacy)
            b.locator('[data-confirm]').click()
            expect(b.locator('[data-status]')).to_contain_text('已匯入教材')
            assert b.evaluate("JSON.parse(localStorage.getItem('edu-week-v2')).subjects.zh.recipe.text") == '木'
            target.set_offline(False)
            checks.append('existing content-only sharing file still imports while the loaded page is offline')
            source.close()
            target.close()
            browser.close()
        result = {'status':'passed', 'checks':checks, 'transport':'manual local file, isolated contexts'}
        (args.evidence / 'receipt.json').write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding='utf-8')
        print(json.dumps(result, ensure_ascii=False))
    finally:
        server.shutdown()
        server.server_close()

if __name__ == '__main__':
    main()
