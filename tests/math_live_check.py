"""Release check of the math papers on the public address. It reads only, and no test event reaches GA4.

python -X utf8 tests/math_live_check.py                      the live site, after a deployment
python -X utf8 tests/math_live_check.py --local <built hub>  the same check before it: the files stand in for the live host
"""
import argparse, json, mimetypes, re
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser(); parser.add_argument('--local', type=Path); parser.add_argument('--channel', default='chrome'); args = parser.parse_args()
HOST = 'https://wordtreegarden.com'
URL = HOST + '/tools/math-exam/'
ALLOWED = {'tool', 'via', 'source', 'method', 'reason', 'route', 'page_location', 'page_referrer', 'page_title', 'send_to', 'from', 'target'}
SECRET = re.compile(r'康軒|南一|翰林|kang-xuan|nan-yi|han-lin|[一二三四五六]年級|公分|答案')

def serve(route):
    path = args.local / route.request.url.removeprefix(HOST).split('?')[0].lstrip('/')
    if path.is_dir(): path /= 'index.html'
    if not path.is_file(): return route.fulfill(status=404)
    route.fulfill(status=200, body=path.read_bytes(), content_type=mimetypes.guess_type(path.name)[0] or 'application/octet-stream')

with sync_playwright() as p:
    browser = p.chromium.launch(**({} if args.channel == 'chromium' else {'channel': args.channel})); context = browser.new_context(viewport={'width': 1360, 'height': 900}, service_workers='block')
    if args.local: context.route(HOST + '/**', serve)
    google = []
    context.route(re.compile(r'https://[^/]*(googletagmanager|google-analytics|analytics\.google)\.com/'), lambda r: (google.append(r.request.url), r.fulfill(status=200, content_type='text/javascript', body='')))
    context.add_init_script('window.printed = 0; window.print = () => { window.printed++; };')
    page = context.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e)))
    # Search: the page may be indexed and is in the sitemap.
    text = lambda path: page.evaluate('async url => { const r = await fetch(url, {cache: "no-store"}); return [r.status, await r.text()]; }', HOST + path)
    page.goto(URL, wait_until='networkidle')
    status, html = text('/tools/math-exam/'); assert status == 200
    assert 'content="index, follow"' in html and f'rel="canonical" href="{URL}"' in html and '題目待教師審閱' in html
    data = [json.loads(x) for x in re.findall(r'<script type="application/ld\+json">(.*?)</script>', html, re.S)]; assert 'FAQPage' in json.dumps(data)
    assert URL in text('/sitemap.xml')[1] and 'Disallow: /' not in text('/robots.txt')[1]
    for path in ('/', '/resources/'): assert '/tools/math-exam/' in text(path)[1], path
    print('SEARCH PASS', flush=True)
    # Every textbook makes a paper; the student paper holds no answers.
    pick = lambda name, value: page.locator(f'input[name=math-{name}][value="{value}"]').check()
    units = 0
    for publisher in ('kang-xuan', 'nan-yi', 'han-lin'):
        for grade in (1, 2, 3, 4, 5, 6):
            for semester in (1, 2):
                for name, value in (('publisher', publisher), ('grade', grade), ('semester', semester), ('range', 'final'), ('count', 20)): pick(name, value)
                units += page.locator('#math-units input').count()
                page.locator('#math-generate').click(); expect(page.locator('#math-status')).to_contain_text('學生卷共')
                paper = page.locator('.math-paper'); assert paper.locator('.math-item').count() == 20
                assert not re.search('常見錯誤|也算對|答案：', paper.inner_text()), (publisher, grade, semester)
    assert units == 332, units
    page.locator('#math-print-student').click(); page.wait_for_function('window.printed === 1')
    page.locator('#math-print-answers').click(); page.wait_for_function('window.printed === 2'); assert '常見錯誤' in page.locator('.math-paper').inner_text()
    print('PAPERS PASS 36 textbooks', units, 'units', flush=True)
    for name, value in (('publisher', 'kang-xuan'), ('grade', 5), ('semester', 1), ('range', 'midterm')): pick(name, value)
    disabled = page.locator('#math-units input[value="1-4"]')
    assert disabled.is_disabled() and not disabled.is_checked() and '還沒有題目' in disabled.locator('..').inner_text()
    assert page.locator('#math-units input:checked').evaluate_all('l => l.map(e => e.value)') == ['1-1', '1-2', '1-3', '1-5']
    pick('range', 'unit'); page.locator('#math-units input[value="1-2"]').check(); pick('count', 10); pick('level', 'mixed')
    expect(page.locator('#math-ratio')).to_have_text('基礎／應用／資料／推理：4：4：0：2')
    pick('range', 'final'); assert page.locator('#math-units input:checked').count() == 9
    # GA4: start, made and print, with fixed values only.
    assert any('gtag/js' in url for url in google), 'GA4 is not loaded on the public host'
    sent = [x for x in page.evaluate('(window.dataLayer || []).map(x => [...x].map(v => v instanceof Date ? String(v) : v))') if x and x[0] == 'event']
    names = [x[1] for x in sent]
    for name, times in (('tool_start', 1), ('tool_generate', 36), ('print_request', 2)): assert names.count(name) == times, (name, names.count(name))
    for _, name, props in (x for x in sent if len(x) > 2):
        assert set(props) <= ALLOWED, (name, props); assert not SECRET.search(json.dumps({k: v for k, v in props.items() if k != 'page_title'}, ensure_ascii=False)), (name, props)
    print('GA4 PASS', {n: names.count(n) for n in dict.fromkeys(names)}, [x for x in sent if x[1] == 'tool_start'][0][2], flush=True)
    assert not errors, errors
    # A wrong build target drops the Chinese and English lesson lists; the live site must have them.
    if not args.local:
        assert 'INCLUDED = null' not in text('/lesson-catalog.js')[1], 'the lesson lists are missing: wrong deployment target'
        print('LESSON LISTS PASS', flush=True)
    browser.close()
