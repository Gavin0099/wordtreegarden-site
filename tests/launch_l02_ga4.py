"""LAUNCH-L02: GA4 adapter forwards only validated, public, minimised events.

python tests/launch_l02_ga4.py SITE CHANNEL

Positive: with a test measurement ID, public pages load gtag once, deny ad
storage/signals, and send page_location = public path + accepted UTM only.
Negative controls: the shipped build off the production host, DNT/GPC, and private / Family
routes never request googletagmanager; no secret from the URL, referrer or
event props ever reaches dataLayer; private pages keep the GA-free CSP.
"""
import json, re, shutil, sys, tempfile, threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

site = Path(sys.argv[1]).resolve()
channel = sys.argv[2] if len(sys.argv) > 2 else 'chromium'
TEST_ID = 'G-TEST12345'
SECRETS = ('SECRETCODE', 'FAMILYID', 'CHILDNAME', '小明', '%E5%B0%8F%E6%98%8E', 'textbook', '/groups/')
GTM = 'googletagmanager.com'
STORY = '/tools/english-story-exam/'
READING = '/reading/low-story/'

# --- static checks on the shipped build ---------------------------------------
ga4 = (site / 'ga4.js').read_text(encoding='utf-8')
# The one allowed storage access: reading the per-browser opt-out key set on /privacy/.
ALLOWED_READ = "window.localStorage.getItem(OPT_OUT_KEY)"
assert ga4.count(ALLOWED_READ) == 1 and "const OPT_OUT_KEY = 'wtg-analytics-optout';" in ga4, 'opt-out check missing'
ga4_scan = ga4.replace(ALLOWED_READ, '')
choice = (site / 'analytics-choice.js').read_text(encoding='utf-8')
for forbidden in ('fetch(', 'sendBeacon', 'XMLHttpRequest', 'document.cookie', 'sessionStorage', 'gtag', 'dataLayer'):
    assert forbidden not in choice, ('analytics-choice.js', forbidden)
privacy = (site / 'privacy' / 'index.html').read_text(encoding='utf-8')
assert 'id="analytics-choice"' in privacy and 'src="/analytics-choice.js"' in privacy, 'privacy page lacks the opt-out switch'
assert re.search(r"const MEASUREMENT_ID = '(?:G-[A-Z0-9]{6,12})?';", ga4), 'MEASUREMENT_ID line must stay a single literal'
assert "const HOST = 'wordtreegarden.com';" in ga4 and 'location.hostname !== HOST' in ga4, 'adapter must be limited to the production host'
for forbidden in ('localStorage', 'sessionStorage', 'document.cookie', 'document.title', 'innerText', 'textContent',
                  '.value', 'user_id', 'set_user', 'XMLHttpRequest', 'sendBeacon', 'location.href', 'location.search', 'location.hash'):
    assert forbidden not in ga4_scan, forbidden
with_ga4, without = 0, 0
for page in site.rglob('*.html'):
    html = page.read_text(encoding='utf-8', errors='ignore')
    rel = page.relative_to(site).as_posix()
    if '/ga4.js' in html:
        with_ga4 += 1
        assert html.index('/measure.js') < html.index('/ga4.js'), rel
        assert 'noindex' not in html, rel
        csp = re.search(r'http-equiv="Content-Security-Policy" content="([^"]+)"', html)
        assert csp is None or GTM in csp.group(1), rel  # /app/ ships without a CSP meta
    else:
        without += 1
        assert GTM not in html, rel  # private pages: neither the adapter nor GA hosts in CSP
assert with_ga4 >= 20, with_ga4
print(f'PASS static: ga4.js on {with_ga4} public pages after measure.js; {without} other pages have no GA host')


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass


def serve(root):
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(root)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, f'http://127.0.0.1:{server.server_port}'


def run(root, checks):
    server, base = serve(root)
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(**({'channel': channel} if channel != 'chromium' else {}))
            checks(browser, base)
            browser.close()
    finally:
        server.shutdown()


def context(browser, base, init='', gtm=None, outside=None):
    ctx = browser.new_context(service_workers='block')
    if init: ctx.add_init_script(init)

    def guard(route):
        url = route.request.url
        if url.startswith((base + '/', 'data:', 'blob:')): return route.continue_()
        if GTM in url and gtm is not None:
            gtm.append(url)
            return route.fulfill(status=200, content_type='text/javascript', body='window.__gtagLoaded = true;')
        if outside is not None: outside.append(url)
        route.abort()
    ctx.route('**/*', guard)
    return ctx


def layer(page):
    return page.evaluate('JSON.parse(JSON.stringify((window.dataLayer || []).map(a => Array.from(a))))')


def action_hits(page):
    return [e for e in layer(page) if e[0] == 'event' and e[1] != 'page_view']


def open_questions(page):
    while page.locator('#story-next').is_visible():
        page.locator('#story-next').click()
    page.locator('#story-questions').click()


def assert_clean(entries):
    blob = json.dumps(entries, ensure_ascii=False)
    for secret in SECRETS:
        assert secret not in blob, (secret, blob)


# --- shipped build served from another host -> nothing loads -------------------------------------
def shipped(browser, base):
    gtm = []
    page = context(browser, base, gtm=gtm).new_page()
    page.goto(base + '/?utm_source=line&utm_medium=social&utm_campaign=202701_launch&utm_content=home')
    page.wait_for_load_state('networkidle')
    assert not gtm and page.evaluate('window.dataLayer === undefined'), gtm
    print('PASS negative: shipped build off wordtreegarden.com loads nothing from Google')


run(site, shipped)

# --- patched copy with a test ID -----------------------------------------------
tmp = Path(tempfile.mkdtemp(prefix='ga4-'))
try:
    patched = tmp / 'site'
    shutil.copytree(site, patched)
    test_js = re.sub(r"const MEASUREMENT_ID = '[^']*';", f"const MEASUREMENT_ID = '{TEST_ID}';", ga4)
    test_js = test_js.replace("const HOST = 'wordtreegarden.com';", "const HOST = '127.0.0.1';")
    (patched / 'ga4.js').write_text(test_js, encoding='utf-8')

    def live(browser, base):
        gtm, outside = [], []
        page = context(browser, base, gtm=gtm, outside=outside).new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(base + '/?utm_source=line&utm_medium=social&utm_campaign=202701_launch&utm_content=home&code=SECRETCODE#FAMILYID',
                  referer='https://www.facebook.com/groups/CHILDNAME/posts/1?x=SECRETCODE')
        page.wait_for_function('() => window.__gtagLoaded === true')
        entries = layer(page)
        assert len(gtm) == 1 and TEST_ID in gtm[0], gtm
        assert ['consent', 'default', {'ad_storage': 'denied', 'ad_user_data': 'denied', 'ad_personalization': 'denied', 'analytics_storage': 'granted'}] in entries
        assert ['set', {'allow_google_signals': False, 'allow_ad_personalization_signals': False}] in entries
        loc = base + '/?utm_source=line&utm_medium=social&utm_campaign=202701_launch&utm_content=home'
        assert ['set', {'page_location': loc, 'page_referrer': 'https://www.facebook.com/'}] in entries, entries
        assert ['config', TEST_ID, {'send_page_view': False}] in entries
        views = [e for e in entries if e[:2] == ['event', 'page_view']]
        assert views == [['event', 'page_view', {'page_location': loc, 'page_referrer': 'https://www.facebook.com/', 'route': 'home'}]], views
        assert_clean(entries)
        print('PASS positive: home pageview = public path + accepted UTM, origin-only referrer, ads/signals off')

        page.goto(base + '/tools/chinese-worksheet/?source=textbook&child=CHILDNAME#SECRETCODE')
        page.wait_for_function('() => window.__gtagLoaded === true')
        page.evaluate("""() => {
            const tool = 'zh_worksheet';
            wtgTrack('tool_start', {tool, via: 'CHILDNAME'});
            wtgTrack('tool_start', {tool, via: 'typed', child: 'CHILDNAME'});
            wtgTrack('tool_start', {tool, via: 'example'});
            wtgTrack('lesson_apply', {tool, outcome: 'SECRETCODE'});
            wtgTrack('lesson_apply', {tool, outcome: 'applied', lesson: 'FAMILYID'});
            wtgTrack('generate_blocked', {tool, reason: 'CHILDNAME'});
            wtgTrack('generate_blocked', {tool, reason: 'empty', words: '小明'});
            window.wtgTrack('tool_generate', {tool: 'zh_worksheet', source: 'custom', words: '小明', child: 'CHILDNAME'});
            window.wtgTrack('tool_generate', {tool: 'zh_worksheet', source: 'SECRETCODE'});
            window.wtgTrack('print_request', {tool: 'zh_worksheet', method: 'mobile_pdf'});
            window.wtgTrack('not_an_event', {tool: 'zh_worksheet'});
        }""")
        entries = layer(page)
        events = [e for e in entries if e[0] == 'event']
        assert events == [
            ['event', 'page_view', {'page_location': base + '/tools/chinese-worksheet/', 'page_referrer': '', 'route': 'chinese_worksheet'}],
            ['event', 'tool_start', {'tool': 'zh_worksheet', 'via': 'typed'}],
            ['event', 'lesson_apply', {'tool': 'zh_worksheet', 'outcome': 'applied'}],
            ['event', 'generate_blocked', {'tool': 'zh_worksheet', 'reason': 'empty'}],
            ['event', 'tool_generate', {'tool': 'zh_worksheet', 'source': 'custom'}],
            ['event', 'print_request', {'tool': 'zh_worksheet', 'method': 'mobile_pdf'}],
        ], events
        assert_clean(entries)
        assert not errors, errors
        assert not outside, outside
        print('PASS positive: tool page drops its query/hash; only schema props are forwarded; invalid events dropped')

        page.goto(base + STORY + '?lesson=SECRETCODE#FAMILYID')
        page.wait_for_function('() => window.__gtagLoaded === true')
        assert not action_hits(page)
        page.locator('#story-choice').select_option('my-pet-cat')
        page.evaluate('() => { window.print = () => { window.printed = (window.printed || 0) + 1; }; }')
        page.locator('#story-print').click()
        page.wait_for_function('() => window.printed === 1')
        page.locator('#story-with-answers').check()
        page.locator('#story-print').click()
        page.wait_for_function('() => window.printed === 2')
        app = page.locator('footer a[href="/app/"]')
        app.evaluate("a => a.addEventListener('click', event => event.preventDefault())")
        app.click()
        assert ['event', 'page_view', {'page_location': base + STORY, 'page_referrer': '', 'route': 'english_story_exam'}] in layer(page)
        assert action_hits(page) == [
            ['event', 'tool_generate', {'tool': 'en_story_exam'}],
            ['event', 'print_request', {'tool': 'en_story_exam', 'method': 'print_dialog'}],
            ['event', 'print_request', {'tool': 'en_story_exam', 'method': 'print_dialog'}],
            ['event', 'app_click', {'target': 'app_page', 'from': 'english_story_exam'}],
        ], action_hits(page)
        assert_clean(layer(page))

        page.goto(base + READING + '?child=CHILDNAME#SECRETCODE')
        page.wait_for_function('() => window.__gtagLoaded === true')
        open_questions(page)
        assert not action_hits(page)
        answers = page.evaluate('questions.map(item => item.correct)')
        for i, answer in enumerate(answers):
            question = page.locator(f'#question-{i + 1}')
            question.locator('input').nth(answer).check()
            question.locator('[data-check]').click()
            if i < len(answers) - 1:
                question.locator('[data-next]').click()
        question.locator('[data-check]').click()
        assert action_hits(page) == [
            ['event', 'reading_start', {'band': 'low'}],
            ['event', 'reading_complete', {'band': 'low'}],
        ], action_hits(page)
        assert ['event', 'page_view', {'page_location': base + READING, 'page_referrer': '', 'route': 'reading_article'}] in layer(page)
        # The new schema drops arbitrary keys even if a caller tries to pass them.
        page.evaluate("""wtgTrack('reading_start', {band: 'low', title: 'CHILDNAME',
            slug: 'SECRETCODE', answer: '小明', correct: true, question: 1, child: 'CHILDNAME', family: 'FAMILYID'})""")
        assert action_hits(page)[-1] == ['event', 'reading_start', {'band': 'low'}]
        assert_clean(layer(page))
        page.locator('#reading-progress-controls summary').click()
        page.locator('[data-save]').click()
        expect(page.locator('[data-resume]')).to_be_visible()
        page.on('dialog', lambda dialog: dialog.accept())
        page.reload()
        page.locator('[data-resume]').click()
        expect(page.locator('#reading-progress')).to_contain_text('四題都完成了')
        question.locator('[data-check]').click()
        assert not action_hits(page), action_hits(page)
        assert not errors and not outside, (errors, outside)
        print('PASS positive: story generation, both print modes, App click and reading hits carry only approved props; restored completion stays silent')

        for name, init in (('DNT', "Object.defineProperty(navigator, 'doNotTrack', {get: () => '1'});"),
                           ('GPC', "Object.defineProperty(navigator, 'globalPrivacyControl', {get: () => true});")):
            hits = []
            protected = context(browser, base, init=init, gtm=hits)
            p = protected.new_page()
            p.goto(base + STORY)
            p.locator('#story-choice').select_option('my-pet-cat')
            assert not hits and p.evaluate('window.dataLayer === undefined'), (name, hits)
            p.goto(base + READING)
            open_questions(p)
            p.locator('#question-1 input').first.check()
            assert not hits and p.evaluate('window.dataLayer === undefined'), (name, hits)
            protected.close()
        print('PASS negative: DNT and GPC load nothing from Google')

        # Opt-out switch on /privacy/: stops this page at once and every later page.
        hits = []
        ctx = context(browser, base, gtm=hits)
        p = ctx.new_page()
        p.goto(base + '/privacy/')
        p.wait_for_function('() => window.__gtagLoaded === true')
        assert p.is_checked('#analytics-choice') and p.is_enabled('#analytics-choice')
        before = len([e for e in layer(p) if e[0] == 'event'])
        p.uncheck('#analytics-choice')
        assert p.evaluate("localStorage.getItem('wtg-analytics-optout')") == '1'
        assert p.evaluate(f"window['ga-disable-{TEST_ID}'] === true")
        p.evaluate("window.wtgTrack('pwa_install', {outcome: 'accepted'})")
        assert len([e for e in layer(p) if e[0] == 'event']) == before, 'event forwarded after opt-out'
        assert '已停止' in p.inner_text('#analytics-choice-status')
        hits.clear()
        p.goto(base + STORY)
        p.locator('#story-choice').select_option('my-pet-cat')
        assert not hits and p.evaluate('window.dataLayer === undefined'), ('opted out', hits)
        p.goto(base + READING)
        open_questions(p)
        p.locator('#question-1 input').first.check()
        assert not hits and p.evaluate('window.dataLayer === undefined'), ('opted out', hits)
        p.goto(base + '/privacy/')
        p.wait_for_load_state('networkidle')
        assert not p.is_checked('#analytics-choice')
        p.check('#analytics-choice')
        assert p.evaluate("localStorage.getItem('wtg-analytics-optout')") is None
        hits.clear()
        p.goto(base + '/tools/chinese-exam/')
        p.wait_for_function('() => window.__gtagLoaded === true')
        assert len(hits) == 1, hits
        ctx.close()
        dnt = context(browser, base, init="Object.defineProperty(navigator, 'globalPrivacyControl', {get: () => true});").new_page()
        dnt.goto(base + '/privacy/')
        dnt.wait_for_load_state('networkidle')
        assert dnt.is_disabled('#analytics-choice') and not dnt.is_checked('#analytics-choice')
        print('PASS opt-out: privacy switch stops GA4 on this page and later pages; re-enabling restores it; GPC shows it as off')

        # A choice in another tab immediately stops an already loaded adapter.
        ctx = context(browser, base, gtm=[])
        a, b = ctx.new_page(), ctx.new_page()
        a.goto(base + '/tools/chinese-exam/')
        a.wait_for_function('() => window.__gtagLoaded === true')
        b.goto(base + '/privacy/')
        b.uncheck('#analytics-choice')
        a.wait_for_function(f"() => window['ga-disable-{TEST_ID}'] === true")
        before = layer(a)
        a.evaluate("window.wtgTrack('pwa_install', {outcome: 'accepted'})")
        assert layer(a) == before
        ctx.close()

        # A failed persistence attempt must still stop this page immediately.
        ctx = context(browser, base, gtm=[], init="""Storage.prototype.setItem = function() {
          throw new DOMException('blocked', 'QuotaExceededError');
        };""")
        p = ctx.new_page()
        errors = []
        p.on('pageerror', lambda e: errors.append(str(e)))
        p.goto(base + '/privacy/')
        p.wait_for_function('() => window.__gtagLoaded === true')
        p.uncheck('#analytics-choice')
        assert p.evaluate(f"window['ga-disable-{TEST_ID}'] === true")
        before = layer(p)
        p.evaluate("window.wtgTrack('pwa_install', {outcome: 'accepted'})")
        assert layer(p) == before
        assert '無法在瀏覽器保存設定' in p.inner_text('#analytics-choice-status')
        assert not errors, errors
        ctx.close()

        # Fail closed: if reading localStorage throws SecurityError, GA4 must not load.
        read_hits = []
        ctx = context(browser, base, gtm=read_hits, init="""Storage.prototype.getItem = function() {
          throw new DOMException('denied', 'SecurityError');
        };""")
        p = ctx.new_page()
        p.goto(base + '/tools/chinese-exam/')
        p.wait_for_load_state('networkidle')
        assert not read_hits and p.evaluate('window.dataLayer === undefined'), read_hits
        ctx.close()
        print('PASS negative: cross-tab opt-out, storage write failure, and storage read fail-closed')

        private = [r for r in ('/account/', '/workbench/', '/teacher/', '/photo/', '/zh-worksheet/', '/beta/')
                   if (patched / r.strip('/') / 'index.html').is_file()]
        assert private, 'no private routes found to check'
        for route in private:
            hits = []
            p = context(browser, base, gtm=hits).new_page()
            p.goto(base + route + '?family=FAMILYID#CHILDNAME')
            p.wait_for_timeout(800)
            # Even a hand-injected adapter must stay inert because measure.js is a no-op here.
            p.add_script_tag(url=base + '/measure.js'); p.add_script_tag(url=base + '/ga4.js')
            assert p.evaluate("wtgTrack('reading_complete', {band: 'low'})") is False
            p.wait_for_timeout(300)
            assert not hits and p.evaluate('window.dataLayer === undefined'), (route, hits)
        print('PASS negative: private routes', ', '.join(private), 'never load gtag, even with the adapter injected')

    run(patched, live)
finally:
    shutil.rmtree(tmp, ignore_errors=True)
print('PASS launch_l02_ga4')
