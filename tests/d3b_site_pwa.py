"""Public PWA installation, offline and privacy checks."""
import hashlib, json, struct, sys, threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(sys.argv[1]).resolve()
channel = sys.argv[2]
STORY_ART = {
    'my-breakfast': 'breakfast',
    'my-pet-cat': 'pet-cat',
    'in-my-classroom': 'in-my-classroom',
    'a-rainy-day': 'a-rainy-day',
    'sunday-with-my-family': 'sunday-with-my-family',
    'after-school-sports': 'after-school-sports',
}
family = (root / "account/family-bootstrap.js").is_file()
if family:
    guard = (root / "account/family-bootstrap.js").read_bytes()
    assert hashlib.sha256(guard).hexdigest() == "f403824af591c196d0e2f7b26c596d38619b6459a447ecedf196551ad8fb3c39"
class Handler(SimpleHTTPRequestHandler):
    upgraded = False
    def do_GET(self):
        if self.path == '/sw.js' and self.upgraded:
            data = (root / 'sw.js').read_bytes().replace(b"wtg-public-", b"wtg-public-upgraded-", 1)
            self.send_response(200)
            self.send_header('Content-Type', 'application/javascript')
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        super().do_GET()
    def end_headers(self):
        if self.path != '/account/family-bootstrap.js' and self.path.startswith(('/account/', '/workbench/', '/english-trial/')):
            self.send_header('Cache-Control', 'no-store')
        super().end_headers()

server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=str(root)))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'
try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(**({'channel': channel} if channel != 'chromium' else {}))
        context = browser.new_context(viewport={'width': 375, 'height': 812})
        page = context.new_page(); errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        response = context.request.get(base + '/assets/brand.webmanifest'); assert response.ok
        manifest = response.json()
        assert all(manifest.get(k) for k in ('name', 'short_name', 'start_url', 'theme_color', 'background_color', 'icons'))
        assert manifest['display'] == 'standalone'
        for icon in manifest['icons']:
            response = context.request.get(base + icon['src']); assert response.ok
            data = response.body(); assert data[:8] == b'\x89PNG\r\n\x1a\n'
            assert '%dx%d' % struct.unpack('>II', data[16:24]) == icon['sizes']
        page.goto(base + '/'); page.evaluate("Promise.race([navigator.serviceWorker.ready, new Promise((_, reject) => setTimeout(() => reject(new Error('SW timeout')), 10000))])")
        assert page.evaluate("Promise.race([navigator.serviceWorker.ready, new Promise((_, reject) => setTimeout(() => reject(new Error('SW timeout')), 10000))]).then(r => new URL(r.active.scriptURL).pathname)") == '/sw.js'
        page.reload(); page.evaluate("Promise.race([navigator.serviceWorker.ready, new Promise((_, reject) => setTimeout(() => reject(new Error('SW timeout')), 10000))])")
        old_cache = page.evaluate("""async () => {
            const names = (await caches.keys()).filter(n => n.startsWith('wtg-public-'));
            await (await caches.open('wtg-public-old-rev')).put('/old', new Response('old'));
            await (await caches.open('other-app-cache')).put('/other', new Response('other'));
            return names[0];
        }""")
        assert old_cache and old_cache != 'wtg-public-old-rev'
        Handler.upgraded = True
        page.evaluate("navigator.serviceWorker.getRegistration().then(r => r.update())")
        page.wait_for_function("""async old => {
            const names = await caches.keys();
            return !names.includes(old) && !names.includes('wtg-public-old-rev') &&
                names.filter(n => n.startsWith('wtg-public-')).length === 1 &&
                names.some(n => n.startsWith('wtg-public-upgraded-'));
        }""", arg=old_cache, timeout=15000)
        # controllerchange can reload the page while an evaluation is starting.
        def eval_stable(expr):
            for attempt in range(3):
                try:
                    return page.evaluate(expr)
                except Exception as exc:
                    if 'Execution context was destroyed' not in str(exc) or attempt == 2:
                        raise
                    page.wait_for_load_state('load')

        assert eval_stable("caches.open('other-app-cache').then(c => c.match('/other')).then(r => r.text())") == 'other'
        for path in ('/account/', '/account/index.html', '/sync.html', '/workbench/', '/english-trial/'):
            page.goto(base + path)
        cached = page.evaluate("caches.keys().then(async names => (await Promise.all(names.map(async n => (await (await caches.open(n)).keys()).map(r => new URL(r.url).pathname)))).flat())")
        assert not [x for x in cached if x.startswith(('/account', '/workbench', '/english-trial')) and not (family and x == '/account/family-bootstrap.js')]
        assert '/lesson-catalog.js' not in cached
        if family: assert '/account/family-bootstrap.js' in cached
        else:
            assert {f'/assets/story-{slug}.webp' for slug in STORY_ART.values()} <= set(cached)
        console_errors = []
        page.on('console', lambda msg: console_errors.append(msg.text) if msg.type == 'error' else None)
        # Warm on-demand assets, including the selected stroke packs, before disconnecting.
        for path in ('/tools/chinese-worksheet/', '/tools/english-dictation/', '/tools/english-flashcards/'):
            page.goto(base + path, wait_until='networkidle')
        assert not console_errors, console_errors
        guest_week = json.dumps({'version': 2, 'subjects': {'zh': {'auto': True, 'recipe': {'text': '日、月', 'readings': []}}, 'en': None}}, ensure_ascii=False)
        if family:
            page.goto(base + '/reading/', wait_until='networkidle')
            page.evaluate("""gw => {
                sessionStorage.setItem('edu-family-scope-v1', JSON.stringify({familyId:'synthetic-family', childId:'synthetic-child'}));
                localStorage.setItem('edu-week-v2', gw);
                localStorage.setItem(ReadingProgress.prefix + 'synthetic', 'guest-reading-sentinel');
            }""", guest_week)
        context.set_offline(True)
        assert page.evaluate("fetch('/lesson-catalog.js', {cache:'no-store'}).then(() => false, () => true)")
        assert page.evaluate("fetch('/english-word-packs.js?token=synthetic', {cache: 'no-store'}).then(() => false, () => true)")
        assert page.evaluate("fetch('/english-word-packs.js', {headers: {Authorization: 'Bearer synthetic'}, cache: 'no-store'}).then(() => false, () => true)")
        for path in ('/tools/chinese-worksheet/', '/tools/english-dictation/', '/tools/english-flashcards/'):
            page.goto(base + path, wait_until='load'); page.wait_for_timeout(500)
            assert page.locator('main').count() and page.evaluate('document.documentElement.scrollWidth <= innerWidth'), path
            assert not page.locator('[data-pwa-install]').count()
            if path == '/tools/chinese-worksheet/':
                page.locator('#zh-input').fill('山、木')
                assert page.locator('#zh-input').input_value() == '山、木'
                page.locator('#zh-input').blur()
                page.locator('#zh-generate').click()
                page.locator('.zh-status', has_text='已產生').wait_for(timeout=10000)
                assert page.locator('[data-zh-preview] .sheet-page, [data-zh-preview] iframe').count() >= 1
            else:
                page.locator('#english-example').click()
                assert page.locator('#dictation-input').input_value().strip()
                page.locator('#dictation-generate').click()
                assert page.locator('[data-dictation-preview]').inner_text().strip()
        page.goto(base + '/zh-worksheet/index.html?local=1', wait_until='load')
        assert page.locator('#characters').count()
        if not family:
            page.goto(base + '/tools/english-story-exam/', wait_until='load')
            for story in STORY_ART:
                page.locator('#story-choice').select_option(story)
                image = page.locator('.student-sheet .story-exam-art')
                assert image.evaluate('async img => { await img.decode(); return img.naturalWidth; }') == 960
        if family:
            page.goto(base + '/tools/chinese-worksheet/', wait_until='load')
            assert page.evaluate("window.EduFamilyLearning && EduFamilyLearning.active()")
            page.evaluate("EduFamilyLearning.ready")
            assert page.locator('[data-load]').is_disabled()
            page.locator('#zh-input').fill('山、木')
            page.locator('[data-save]').click()
            page.wait_for_timeout(250)
            assert page.evaluate("localStorage.getItem('edu-week-v2')") == guest_week
            page.goto(base + '/reading/', wait_until='load')
            assert page.evaluate("window.EduFamilyLearning && EduFamilyLearning.active()")
            page.evaluate("EduFamilyLearning.ready")
            assert page.evaluate("""async () => {
                try { ReadingProgress.readSaved('synthetic'); return false; } catch (_) {}
                try { await ReadingProgress.saveStored('synthetic', null); return false; } catch (_) {}
                return localStorage.getItem(ReadingProgress.prefix + 'synthetic') === 'guest-reading-sentinel';
            }""" )
        for path in ('/account/', '/account/index.html', '/sync.html', '/workbench/', '/english-trial/'):
            try:
                page.goto(base + path, timeout=10000)
            except Exception as exc:
                assert 'ERR_INTERNET_DISCONNECTED' in str(exc) or 'ERR_FAILED' in str(exc), str(exc)
            else:
                raise AssertionError('private page unexpectedly available offline: ' + path)
        assert not errors, errors
        context.set_offline(False)
        page.goto(base + '/', wait_until='load')
        eval_stable("navigator.serviceWorker.ready.then(r => r.active && r.active.postMessage({type: 'WTG_SW_UNREGISTER'}))")
        page.wait_for_function("""async () =>
            !(await caches.keys()).some(n => n.startsWith('wtg-public-')) &&
            (await navigator.serviceWorker.getRegistrations()).length === 0
        """, timeout=15000)
        assert eval_stable("caches.open('other-app-cache').then(c => c.match('/other')).then(r => r.text())") == 'other'
        assert not errors, errors
        browser.close()
finally:
    server.shutdown(); server.server_close()
print('PASS manifest, worker update and unregister, offline tools, privacy and mobile layout')
