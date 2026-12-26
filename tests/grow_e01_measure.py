"""GROW-E01 D1-D3: local event dispatcher, share UTM and print QR redirects.

python tests/grow_e01_measure.py SITE CHANNEL

Positive: public triggers emit enum-only events and nothing leaves the browser.
Negative control: private / Family routes never load or run the dispatcher and
never see an event, even when the script is injected and the URL holds secrets.
"""
import json, re, sys, threading
from functools import partial
from html.parser import HTMLParser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qsl, parse_qs, urljoin, urlsplit
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
site = Path(sys.argv[1]).resolve()
channel = sys.argv[2] if len(sys.argv) > 2 else 'chromium'
links = json.loads((ROOT / 'edu-hub/utm-links.json').read_text(encoding='utf-8'))
family = (site / 'account/family-bootstrap.js').is_file()
SECRETS = ('SECRETCODE', 'FAMILYID', 'CHILDNAME', '%E5%B0%8F%E6%98%8E', '小明', 'EXAMID')


class Head(HTMLParser):
    def __init__(self):
        super().__init__()
        self.scripts, self.canonical, self.og_url, self.robots, self.refresh = [], [], [], [], []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'script' and a.get('src'): self.scripts.append(a['src'])
        if tag == 'script' and not a.get('src') and a.get('type') != 'application/ld+json': self.scripts.append('<inline>')
        if tag == 'link' and a.get('rel') == 'canonical': self.canonical.append(a.get('href'))
        if tag == 'meta' and a.get('property') == 'og:url': self.og_url.append(a.get('content'))
        if tag == 'meta' and a.get('name') == 'robots': self.robots.append(a.get('content'))
        if tag == 'meta' and (a.get('http-equiv') or '').lower() == 'refresh': self.refresh.append(a.get('content'))


def head(rel):
    parser = Head(); parser.feed((site / rel).read_text(encoding='utf-8')); return parser


# ---- Static artifact checks -------------------------------------------------
catalog = json.loads((site / 'resources.json').read_text(encoding='utf-8'))
public_pages = [item['path'].strip('/') + '/index.html' if item['path'] != '/' else 'index.html' for item in catalog]
measurement_exclusions = {
    '/credits/': 'Attribution reference only, outside the measured tool and reading flows.',
    '/tools/chinese-idioms/': 'New GA4 collection needs the owner\'s approval; none was given for this page.',
}
measurement_paths = []
for file in sorted(site.rglob('*.html')):
    rel = file.relative_to(site).as_posix()
    path = '/' + rel.removesuffix('index.html') if file.name == 'index.html' else '/' + rel
    page_url = 'https://wordtreegarden.com' + path
    if any(urlsplit(urljoin(page_url, src))[:3] == ('https', 'wordtreegarden.com', '/measure.js')
           for src in head(rel).scripts):
        measurement_paths.append(path)
assert measurement_paths
assert all(reason.strip() and path in measurement_paths for path, reason in measurement_exclusions.items())
for rel in public_pages:
    page = head(rel)
    assert page.scripts.count('/measure.js') == 1, rel
    for url in page.canonical + page.og_url:
        assert 'utm_' not in url and '?' not in url, (rel, url)
private_pages = ['account/index.html', 'workbench/index.html', 'tools/chinese-curriculum/index.html',
                 'teacher/vocabulary.html', 'teacher/exam.html', 'teacher/review.html', 'zh-worksheet/index.html',
                 'zh-worksheet/embedded.html', '404.html']
private_pages += [p.relative_to(site).as_posix() for p in (site / 'english-trial').rglob('*.html')]
private_pages += [p for p in ('photo/index.html', 'account/sync.html', 'sync.html') if (site / p).is_file()]
for rel in private_pages:
    assert 'measure.js' not in (site / rel).read_text(encoding='utf-8'), rel
for name in ('sitemap.xml', 'llms.txt', 'resources.json', 'robots.txt'):
    text = (site / name).read_text(encoding='utf-8')
    assert 'utm_' not in text and '/q/' not in text, name
redirects = {}
for code, entry in links['print_qr'].items():
    rel = f'q/{code}/index.html'
    page = head(rel)
    assert page.scripts == [] and page.canonical == [] and any('noindex' in r for r in page.robots), rel
    (refresh,) = page.refresh
    target = re.fullmatch(r'0; url=(.+)', refresh).group(1)
    parts = urlsplit(target)
    query = {k: v[0] for k, v in parse_qs(parts.query).items()}
    assert parts.path == entry['target'] and not parts.netloc, rel
    assert query.pop('openExternalBrowser', None) == ('1' if entry['target'] in ('/tools/chinese-worksheet/', '/tools/chinese-exam/') else None), rel
    assert query == {'utm_source': 'print', 'utm_medium': 'qr', 'utm_campaign': 'worksheet_footer', 'utm_content': entry['utm_content']}, rel
    assert entry['qr_asset'] is None or (site / entry['qr_asset']).is_file(), entry
    redirects[code] = (entry['target'], entry['utm_content'])
for channel_row in links['channels']:
    for key in ('utm_source', 'utm_medium'):
        assert re.fullmatch(r'[a-z0-9_]+', channel_row[key]), channel_row
# LAUNCH-L06: every registered campaign link must be postable as-is and accepted by measure.js.
pairs = {(row['utm_source'], row['utm_medium']) for row in links['channels']}
route_keys = {v: k for k, v in links['route_keys'].items()}
seen = set()
for camp in links['campaigns']:
    name = camp['utm_campaign']
    assert re.fullmatch(r'20\d{4}_[a-z0-9_]{1,30}', name) and name not in seen, name
    seen.add(name)
    for url in camp['links']:
        parts = urlsplit(url)
        assert parts.scheme == 'https' and parts.netloc == 'wordtreegarden.com' and not parts.fragment, url
        keys = [k for k, _ in parse_qsl(parts.query)]
        query = dict(parse_qsl(parts.query))
        chinese = parts.path in ('/tools/chinese-worksheet/', '/tools/chinese-exam/')
        assert (keys[0] == 'openExternalBrowser' and query.pop('openExternalBrowser') == '1') if chinese else 'openExternalBrowser' not in keys, url
        assert set(query) == {'utm_source', 'utm_medium', 'utm_campaign', 'utm_content'}, url
        assert (query['utm_source'], query['utm_medium']) in pairs and query['utm_campaign'] == name, url
        assert route_keys.get(query['utm_content']) == parts.path, url
        assert all(re.fullmatch(r'[a-z0-9_]+', v) for v in query.values()), url
measure = (site / 'measure.js').read_text(encoding='utf-8')
for forbidden in ('fetch(', 'sendBeacon', 'XMLHttpRequest', 'WebSocket', 'localStorage', 'sessionStorage', 'document.cookie', 'Image(', 'importScripts', 'document.title', 'location.href,', 'referrer'):
    assert forbidden not in measure, forbidden
print('PASS static: dispatcher only on', len(public_pages), 'public pages; clean canonical; noindex QR redirects')


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass


server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(site)))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'
INIT = """
window.__wtgEvents = [];
addEventListener('wtg:track', e => window.__wtgEvents.push(JSON.parse(JSON.stringify(e.detail))));
Object.defineProperty(navigator, 'share', {configurable: true, value: undefined});
Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText: async v => { window.copiedLink = v; }}});
navigator.sendBeacon = () => { window.__beacon = true; return false; };
"""


def events(page):
    return page.evaluate('window.__wtgEvents')


def names(page):
    return [e['name'] for e in events(page)]


def actions(page):
    return [(event['name'], event['props']) for event in events(page) if event['name'] != 'pageview']


def start_questions(page):
    while page.locator('#story-next').is_visible():
        page.locator('#story-next').click()
    page.locator('#story-questions').click()


def check_measurement_coverage(browser):
    # Use the real built dispatcher at each built path without loading unrelated page assets.
    context = browser.new_context(service_workers='block')
    context.add_init_script(INIT)
    page = context.new_page()
    page.route('**/*', lambda route: route.fulfill(
        content_type='text/html', body='<script src="/measure.js"></script>'
    ) if route.request.is_navigation_request() else route.continue_())
    try:
        missing, routes = [], {}
        for path in measurement_paths:
            page.goto(base + path)
            if path in measurement_exclusions:
                assert page.evaluate('window.wtgTrack.enabled') is False and not events(page), path
                continue
            if page.evaluate('window.wtgTrack?.enabled') is not True or names(page) != ['pageview']:
                missing.append(path)
            else:
                routes[path] = events(page)[0]['props']
        assert not missing, f'Built pages load measure.js but are rejected by its allowlist: {missing}'
        for path, props in routes.items():
            expected_route = links['route_keys'].get(path)
            if expected_route is None and re.fullmatch(r'/reading/[a-z0-9-]+/', path):
                expected_route = links['route_keys']['/reading/<slug>/']
            assert expected_route and props == {'route': expected_route}, (path, props)
    finally:
        context.close()
    print('PASS coverage:', len(measurement_paths), 'built pages load measure.js;', len(measurement_exclusions), 'exclusions')


try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(**({'channel': channel} if channel != 'chromium' else {}))
        check_measurement_coverage(browser)
        context = browser.new_context(accept_downloads=True, service_workers='block')
        context.add_init_script(INIT)
        outside, posts, measure_loads = [], [], []

        def guard(route):
            url = route.request.url
            if route.request.method != 'GET': posts.append(url)
            if url.startswith((base + '/', 'data:', 'blob:')):
                if urlsplit(url).path == '/measure.js': measure_loads.append(route.request.frame.url if route.request.frame else url)
                route.continue_()
            else:
                outside.append(url); route.abort()
        context.route('**/*', guard)
        page = context.new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('dialog', lambda d: d.accept())

        # Pageview keeps the path and valid UTM only; everything else in the URL is dropped.
        page.goto(base + '/?utm_source=line&utm_medium=social&utm_campaign=202701_grade1_exam&utm_content=home'
                  '&code=SECRETCODE&family=FAMILYID&child=%E5%B0%8F%E6%98%8E#CHILDNAME', wait_until='load')
        page.wait_for_function('() => window.wtgTrack && window.wtgTrack.enabled === true')
        (view,) = events(page)
        assert view == {**view, 'name': 'pageview', 'path': '/', 'props': {'route': 'home', 'utm_source': 'line', 'utm_medium': 'social', 'utm_campaign': '202701_grade1_exam', 'utm_content': 'home'}}, view
        page.goto(base + '/resources/?utm_source=%E5%B0%8F%E6%98%8E&utm_medium=social&utm_campaign=Ms.Wang+class&utm_content=x', wait_until='load')
        assert events(page)[0]['props'] == {'route': 'resources', 'utm_medium': 'social', 'utm_content': 'x'}, events(page)
        # Enum enforcement: free text drops the event, unknown keys are dropped, unknown events refused.
        assert page.evaluate("wtgTrack('tool_generate', {tool: 'zh_exam', source: '山水日月'})") is False
        assert page.evaluate("wtgTrack('lesson_opened', {tool: 'zh_exam'})") is False
        assert page.evaluate("wtgTrack('pdf_saved', {})") is False
        assert page.evaluate("wtgTrack('pdf_saved', {tool: 'zh_exam', words: '山 ㄕㄢ', child: 'CHILDNAME'})") is True
        assert events(page)[-1]['props'] == {'tool': 'zh_exam'}
        assert page.evaluate("wtgTrack.buffer.length") == len(events(page))
        # Delegated Family CTA and App links.
        page.goto(base + '/', wait_until='load')
        block = "el => el.addEventListener('click', e => e.preventDefault())"
        account = page.locator('header a[href="/account/"]').first; account.evaluate(block); account.click()
        store = page.locator('a[href^="https://apps.apple.com/"]').first; store.evaluate(block); store.click()
        assert [(e['name'], e['props']) for e in events(page)[1:]] == [
            ('family_cta_click', {'from': 'home'}), ('app_click', {'target': 'ios_app', 'from': 'home'})], events(page)
        page.evaluate("dispatchEvent(new Event('appinstalled'))")
        assert events(page)[-1]['props'] == {'outcome': 'installed'}

        # English dictation / spelling / cards: generate and print with the per-tool QR.
        for route, tool, qr in (('english-dictation', 'en_dictation', 'd'), ('english-spelling', 'en_spelling', 's'),
                                ('english-flashcards', 'en_cards', 'c')):
            page.goto(base + f'/tools/{route}/', wait_until='load')
            page.evaluate('() => { window.print = () => { window.printed = (window.printed || 0) + 1; }; }')
            page.locator('#english-example').click(); page.locator('#dictation-generate').click()
            page.locator('#dictation-print').click()
            assert page.evaluate('window.printed') == 1
            assert [(e['name'], e['props']) for e in events(page)[1:]] == [
                ('tool_start', {'tool': tool, 'via': 'example'}),
                ('tool_generate', {'tool': tool}), ('print_request', {'tool': tool, 'method': 'print_dialog'})], events(page)
            assert page.locator(f'.print-brand-footer img[src="/assets/qr-print-{qr}.svg"]').count() >= 1, route

        # Initial preview, filters preserving the same story, and answer visibility are not generation.
        page.goto(base + '/tools/english-story-exam/')
        assert events(page)[0]['props'] == {'route': 'english_story_exam'} and not actions(page)
        choice = page.locator('#story-choice')
        page.locator('#story-grade').select_option(index=1)
        assert not actions(page)
        choice.select_option('my-pet-cat')
        page.locator('#story-grade').select_option(index=2)
        assert actions(page) == [('tool_generate', {'tool': 'en_story_exam'})] * 2, events(page)
        page.evaluate('() => { window.print = () => { window.printed = (window.printed || 0) + 1; }; }')
        page.locator('#story-print').click()
        page.wait_for_function('() => window.printed === 1')
        page.locator('#story-with-answers').check()
        expect(page.locator('#story-preview .parent-answer-sheet')).to_be_visible()
        page.locator('#story-print').click()
        page.wait_for_function('() => window.printed === 2')
        app = page.locator('footer a[href="/app/"]')
        app.evaluate(block); app.click()
        assert actions(page) == [
            ('tool_generate', {'tool': 'en_story_exam'}),
            ('tool_generate', {'tool': 'en_story_exam'}),
            ('print_request', {'tool': 'en_story_exam', 'method': 'print_dialog'}),
            ('print_request', {'tool': 'en_story_exam', 'method': 'print_dialog'}),
            ('app_click', {'target': 'app_page', 'from': 'english_story_exam'}),
        ], events(page)

        # Chinese exam: generate, print, then share with UTM while canonical stays clean.
        page.goto(base + '/tools/chinese-exam/', wait_until='load')
        page.evaluate('() => { window.print = () => { window.printed = 1; }; }')
        page.locator('[data-source=custom]').click()
        page.locator('#words').fill('山 ㄕㄢ\n小明 ㄒㄧㄠˇ ㄇㄧㄥˊ'); page.locator('#generate').click(); page.locator('#print').click()
        assert [(e['name'], e['props']) for e in events(page)[1:]] == [
            ('tool_start', {'tool': 'zh_exam', 'via': 'typed'}),
            ('tool_generate', {'tool': 'zh_exam', 'source': 'custom'}), ('print_request', {'tool': 'zh_exam', 'method': 'print_dialog'})], events(page)
        assert page.locator('img[src="/assets/qr-print-e.svg"]').count() >= 1
        page.locator('.public-share button').click()
        expect(page.locator('.public-share [role=status]')).to_contain_text('已複製')
        assert page.evaluate('window.copiedLink') == ('https://wordtreegarden.com/tools/chinese-exam/?openExternalBrowser=1&utm_source=site_share'
                                                      '&utm_medium=share_button&utm_campaign=share&utm_content=chinese_exam')
        assert events(page)[-1]['name'] == 'share_click' and events(page)[-1]['props'] == {'route': 'chinese_exam', 'outcome': 'copied'}
        assert page.locator('link[rel=canonical]').get_attribute('href') == 'https://wordtreegarden.com/tools/chinese-exam/'
        page.evaluate("Object.defineProperty(navigator, 'share', {value: async () => { throw new DOMException('cancel', 'AbortError'); }})")
        page.locator('.public-share button').click()
        page.wait_for_function("() => window.__wtgEvents.at(-1).props.outcome === 'cancelled'")
        # The one-click retest from the answers and the saved review bank use the same source.
        page.locator('#answers').click()
        page.locator('#retest-panel .retest-item input').first.check()
        page.locator('#retest-generate').click()
        expect(page.locator('#status')).to_contain_text('錯題產生複習卷')
        assert actions(page)[-1] == ('tool_generate', {'tool': 'zh_exam', 'source': 'review'})
        page.locator('[data-source=review]').click()
        page.locator('#retest-bank-generate').click()
        assert [props for name, props in actions(page) if name == 'tool_generate'] == [
            {'tool': 'zh_exam', 'source': 'custom'},
            {'tool': 'zh_exam', 'source': 'review'},
            {'tool': 'zh_exam', 'source': 'review'},
        ], events(page)

        # Chinese worksheet: generate and save a PDF through the embedded engine.
        page.goto(base + '/tools/chinese-worksheet/', wait_until='load')
        page.wait_for_function("() => typeof document.querySelector('.zh-engine')?.contentWindow?.renderSheets === 'function'", timeout=30000)
        page.locator('#zh-input').fill('山水'); page.locator('#zh-generate').click()
        expect(page.locator('#zh-download')).to_be_enabled(timeout=60000)
        with page.expect_download(timeout=100000):
            page.locator('#zh-download').click()
        page.wait_for_function("() => window.__wtgEvents.some(e => e.name === 'pdf_saved')", timeout=30000)
        assert [(e['name'], e['props']) for e in events(page)[1:]] == [
            ('tool_start', {'tool': 'zh_worksheet', 'via': 'typed'}),
            ('tool_generate', {'tool': 'zh_worksheet'}), ('pdf_saved', {'tool': 'zh_worksheet'})], events(page)

        # Reading print sheet.
        page.goto(base + '/reading/low-story/?print=student', wait_until='load')
        page.evaluate('() => { window.print = () => {}; }'); page.locator('#print-button').click()
        assert events(page)[-1]['props'] == {'tool': 'reading', 'method': 'print_dialog'}
        assert page.locator('img[src="/assets/qr-print-r.svg"]').count() >= 1

        # Exercise real reading and save/resume controls, without relying on a storage schema fixture.
        reading_path = '/reading/low-story/'
        page.goto(base + reading_path + '?child=CHILDNAME#SECRETCODE')
        start_questions(page)
        assert not actions(page)
        assert page.evaluate("wtgTrack('reading_start', {band: 'CHILDNAME'})") is False
        answers = page.evaluate('questions.map(item => item.correct)')
        assert len(answers) == 4
        start = ('reading_start', {'band': 'low'})
        complete = ('reading_complete', {'band': 'low'})
        first = page.locator('#question-1')
        first.locator('input').nth((answers[0] + 1) % 3).check()
        assert actions(page) == [start]
        first.locator('[data-check]').click()
        first.locator('[data-reveal]').click()
        page.locator('#return-question').click()
        assert actions(page) == [start]
        for index, answer in enumerate(answers[:3]):
            question = page.locator(f'#question-{index + 1}')
            question.locator('input').nth(answer).check()
            question.locator('[data-check]').click()
            question.locator('[data-next]').click()
        page.locator('#reading-progress-controls summary').click()
        page.locator('[data-save]').click()
        expect(page.locator('[data-resume]')).to_be_visible()
        assert actions(page) == [start]
        page.reload()
        page.locator('[data-resume]').click()
        expect(page.locator('#reading-progress')).to_contain_text('3 / 4')
        assert not actions(page)
        last = page.locator('#question-4')
        last.locator('input').nth(answers[3]).check()
        assert actions(page) == [start]
        last.locator('[data-check]').click()
        assert actions(page) == [start, complete]
        last.locator('input').nth((answers[3] + 1) % 3).check()
        last.locator('[data-check]').click()
        last.locator('input').nth(answers[3]).check()
        last.locator('[data-check]').click()
        assert actions(page) == [start, complete]
        assert all(event['path'] == reading_path for event in events(page)), events(page)
        page.locator('#reading-progress-controls summary').click()
        page.locator('[data-save]').click()
        expect(page.locator('#reading-progress-controls [role=status]')).to_have_text('已保留這篇的進度。')
        page.reload()
        page.locator('[data-resume]').click()
        expect(page.locator('#reading-progress')).to_contain_text('四題都完成了')
        last.locator('[data-check]').click()
        assert not actions(page)
        page.goto(base + '/reading/')
        start_questions(page)
        page.locator('#question-1 input').first.check()
        assert actions(page) == [start], events(page)
        # Articles written before gradeBand existed must still report a level.
        page.goto(base + '/reading/plant-care/')
        start_questions(page)
        page.locator('#question-1 input').first.check()
        assert actions(page) == [start], events(page)

        # Printed QR short paths land on the tool with print attribution.
        for code, (target, content) in redirects.items():
            page.goto(base + f'/q/{code}/')
            page.wait_for_url(re.compile(re.escape(base + target) + r'\?'), timeout=10000)
            page.wait_for_function("() => window.__wtgEvents.some(e => e.name === 'pageview')")
            assert events(page)[0]['props'] | {'route': None} == {'route': None, 'utm_source': 'print', 'utm_medium': 'qr', 'utm_campaign': 'worksheet_footer', 'utm_content': content}, (code, events(page))

        # Do Not Track / Global Privacy Control: dispatcher present but inert during the new actions.
        for flag, value in (('doNotTrack', "'1'"), ('globalPrivacyControl', 'true')):
            protected = browser.new_context(service_workers='block')
            protected.add_init_script(INIT + f"Object.defineProperty(navigator, '{flag}', {{value: {value}}});")
            protected.route('**/*', guard)
            quiet = protected.new_page()
            quiet.goto(base + '/tools/english-story-exam/')
            quiet.locator('#story-choice').select_option('my-pet-cat')
            assert quiet.evaluate('wtgTrack.enabled') is False and not events(quiet)
            quiet.goto(base + reading_path)
            start_questions(quiet)
            quiet.locator('#question-1 input').first.check()
            assert not events(quiet) and quiet.evaluate('wtgTrack.buffer.length') == 0
            protected.close()
        print('PASS public actions: generation, review, print, PDF, share, App, Family CTA, install, reading; DNT/GPC inert')

        # ---- Negative control: private and Family routes --------------------------
        private_urls = ['/account/?code=SECRETCODE&state=FAMILYID', '/account/#support', '/workbench/',
                        '/tools/chinese-curriculum/', '/teacher/vocabulary.html?id=FAMILYID&book=EXAMID',
                        '/teacher/exam.html?exam=EXAMID', '/teacher/review.html?id=FAMILYID',
                        '/zh-worksheet/index.html?local=1']
        if (site / 'photo/index.html').is_file(): private_urls.append('/photo/')
        if (site / 'account/sync.html').is_file(): private_urls.append('/account/sync.html?code=SECRETCODE')
        if (site / 'english-trial/try-one.html').is_file(): private_urls.append('/english-trial/try-one.html')
        for url in private_urls:
            measure_loads.clear()
            page.goto(base + url, wait_until='load')
            page.wait_for_timeout(300)
            assert not measure_loads, (url, measure_loads)
            assert page.evaluate('typeof window.wtgTrack') == 'undefined', url
            assert events(page) == [], url
        organic_errors = list(errors)  # window.stop() below aborts page loads on purpose
        # Even if the script were injected, the route guard leaves an inert stub.
        for url in ('/account/?code=SECRETCODE', '/workbench/', '/teacher/exam.html?exam=EXAMID', '/q/e/x', '/zh-worksheet/embedded.html?local=1'):
            page.goto(base + url, wait_until='domcontentloaded')
            page.evaluate("() => { window.stop(); }")
            page.add_script_tag(url='/measure.js')
            assert page.evaluate("wtgTrack('pageview', {route: 'home'})") is False, url
            assert page.evaluate("wtgTrack('reading_complete', {band: 'low'})") is False, url
            assert page.evaluate("wtgTrack('tool_start', {tool: 'zh_exam', via: 'typed'})") is False, url
            assert page.evaluate("wtgTrack.enabled") is False and page.evaluate('wtgTrack.buffer.length') == 0, url
            assert events(page) == [], url
        print('PASS negative control: no dispatcher or events on', len(private_urls), 'private routes, inert when injected')

        # Family builds load the existing account SDK and project; never a measurement host.
        allowed_outside = ('https://ejsjuyrpoqybpombxwsx.supabase.co/', 'https://cdn.jsdelivr.net/npm/@supabase/') if family else ()
        assert all(u.startswith(allowed_outside) for u in outside) if allowed_outside else not outside, outside
        assert not posts, posts
        for checked in (page,):
            assert not checked.evaluate('window.__beacon || false')
        everything = json.dumps(outside + posts)
        assert not any(secret in everything for secret in SECRETS), everything
        assert not organic_errors, organic_errors
        browser.close()
finally:
    server.shutdown(); server.server_close()
print('PASS GROW-E01: local-only dispatcher, enum events, share UTM, QR redirects, private-route negative control')
