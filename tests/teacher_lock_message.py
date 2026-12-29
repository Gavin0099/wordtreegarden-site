"""Offline guest lock and entry notice regression. Run against a built hub."""
import argparse, functools, http.server, threading
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

parser = argparse.ArgumentParser()
parser.add_argument('site', type=Path)
parser.add_argument('browser', choices=['chrome', 'chromium', 'webkit'])
args = parser.parse_args()
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args): pass
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(args.site)))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'
A = '登入家庭帳號時，不能使用班級詞庫。'
B = '這個瀏覽器不允許網站儲存資料，無法開啟班級詞庫。請允許本站儲存資料，再重新開啟這一頁。'
C = '班級詞庫沒有載入成功，已先鎖定，避免蓋掉原有資料。請重新整理這一頁。'
NOTICE = '登入家庭帳號時不能使用；登出後可開啟。'
KEY = 'wordtree.teacher.guest.v1:write_practice_vocabulary_v2'
DATA = '{"books":[],"words":[],"exams":[]}'
with sync_playwright() as p:
    browser = getattr(p, 'webkit' if args.browser == 'webkit' else 'chromium').launch(**({'channel':'chrome'} if args.browser == 'chrome' else {}))
    def context(**kwargs):
        c = browser.new_context(service_workers='block', **kwargs)
        c.route('**/*', lambda route: route.continue_() if route.request.url.startswith(base + '/') else route.abort())
        return c
    for page_name in ('vocabulary', 'exam', 'review'):
        for marker in ('session', 'key', 'auth'):
            c = context(); page = c.new_page(); page.goto(base + '/workbench/', wait_until='domcontentloaded')
            page.evaluate("([key, data, marker]) => { localStorage.setItem(key, data); if (marker === 'session') sessionStorage.setItem('edu-family-scope-v1', 'synthetic'); else localStorage.setItem(marker === 'key' ? 'write_practice_key' : 'write-practice-auth:synthetic', 'synthetic'); }", [KEY, DATA, marker])
            page.goto(base + '/teacher/' + page_name + '.html', wait_until='domcontentloaded')
            guard = page.locator('#guestGuard'); expect(guard).to_be_visible(); expect(guard).to_contain_text(A)
            expect(guard).to_contain_text('這裡的詞庫、考卷與錯題只存在這個瀏覽器，不會同步到家庭帳號。資料沒有刪除。')
            expect(guard).to_contain_text('要使用時，請先到帳號頁登出，再重新開啟這一頁。')
            expect(guard).to_contain_text('如果帳號頁顯示還沒登入，表示上次登入沒有完成；請先登入一次，再登出。')
            assert '重試' not in guard.inner_text() and '確認連線' not in guard.inner_text()
            assert guard.locator('a').evaluate_all('(a) => a.map(x => [x.textContent, x.getAttribute("href")])') == [['前往帳號頁', '/account/'], ['回練習桌', '/workbench/']]
            assert page.locator('body > :not(#guestGuard):visible').count() == 0
            assert page.evaluate('(k) => localStorage.getItem(k)', KEY) == DATA
            page.evaluate("() => { sessionStorage.removeItem('edu-family-scope-v1'); localStorage.removeItem('write_practice_key'); localStorage.removeItem('write-practice-auth:synthetic'); }")
            page.goto(base + '/teacher/' + page_name + '.html', wait_until='domcontentloaded')
            expect(guard).to_be_hidden(); assert page.evaluate('(k) => localStorage.getItem(k)', KEY) == DATA
            c.close()
    # A real guest library, made in the page, is hidden while locked and complete again afterwards.
    c = context(); page = c.new_page(); page.goto(base + '/teacher/vocabulary.html')
    page.locator('[name="name"]').first.fill('合成測試班'); page.locator('[name="publisher"]').first.fill('合成出版社')
    page.locator('#bookForm button[type=submit]').click(); expect(page.locator('#bookNotice')).to_contain_text('已建立')
    before = page.evaluate('JSON.stringify(Object.entries(localStorage).sort())')
    page.evaluate("localStorage.setItem('write-practice-auth:synthetic-code-verifier','synthetic')"); page.reload()
    expect(page.locator('#guestGuard')).to_contain_text(A); assert '合成測試班' not in page.locator('body').inner_text()
    page.evaluate("localStorage.removeItem('write-practice-auth:synthetic-code-verifier')"); page.reload()
    expect(page.locator('#bookSelect')).to_contain_text('合成測試班')
    assert page.evaluate('JSON.stringify(Object.entries(localStorage).sort())') == before; c.close()
    c = context(); page = c.new_page(); page.goto(base + '/teacher/vocabulary.html'); other = c.new_page(); other.goto(base + '/workbench/')
    other.evaluate("localStorage.setItem('write_practice_key','synthetic')")
    expect(page.locator('#guestGuard')).to_contain_text(A)
    page.evaluate("window.changes=0; new MutationObserver(() => window.changes++).observe(document.querySelector('#guestGuard'), {childList:true,subtree:true,characterData:true})")
    page.wait_for_timeout(1100); assert page.evaluate('window.changes') == 0
    other.evaluate("localStorage.removeItem('write_practice_key')"); page.bring_to_front(); page.wait_for_timeout(600)
    expect(page.locator('#guestGuard')).to_contain_text(A); c.close()
    c = context(); c.add_init_script("Object.defineProperty(window, 'sessionStorage', {get() { throw new Error('blocked'); }});")
    page = c.new_page(); page.goto(base + '/teacher/vocabulary.html', wait_until='domcontentloaded'); expect(page.locator('#guestGuard')).to_have_text(B + '回練習桌'); c.close()
    c = context(); page = c.new_page(); page.goto(base + '/teacher/vocabulary.html'); page.evaluate('teacherEntryFailed()'); expect(page.locator('#guestGuard')).to_have_text(C + '回練習桌'); c.close()
    for width in (360, 390):
        for path, selector in (('/workbench/', '.dashboard-start'), ('/tools/chinese-exam/', '.teacher-entry a')):
            c = context(viewport={'width':width, 'height':844}); page = c.new_page(); page.goto(base + path)
            link = page.locator(selector); expect(link).to_be_visible(); assert link.get_attribute('aria-describedby') is None; assert page.get_by_text(NOTICE).count() == 0 or page.get_by_text(NOTICE).is_hidden()
            page.evaluate("localStorage.setItem('write_practice_key','synthetic'); dispatchEvent(new Event('edu-family-sync-changed'))")
            notice = page.get_by_text(NOTICE); expect(notice).to_be_visible(); assert link.get_attribute('aria-describedby') == notice.get_attribute('id')
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            page.emulate_media(media='print'); expect(notice).to_be_hidden(); page.emulate_media(media='screen')
            page.evaluate("localStorage.removeItem('write_practice_key'); dispatchEvent(new Event('edu-family-sync-changed'))")
            expect(notice).to_be_hidden(); assert link.get_attribute('aria-describedby') is None; c.close()
    browser.close()
server.shutdown()
print('teacher lock and entry notices passed')
