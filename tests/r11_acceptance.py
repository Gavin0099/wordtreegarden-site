"""Local-only R11 browser smoke. Requires playwright and pypdf; --receipt is outside the served tree."""
import argparse
import hashlib
import json
import re
import socket
import subprocess
import sys
import time
from io import BytesIO
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import urlopen
from xml.etree import ElementTree
from playwright.sync_api import sync_playwright, expect
from pypdf import PdfReader

ROUTES = ['/', '/workbench/', '/tools/chinese-worksheet/', '/tools/english-dictation/',
          '/tools/english-spelling/', '/tools/chinese-exam/', '/tools/english-flashcards/',
          '/reading/', '/reading/library/']
STARTER_ASSET = re.compile(r'/zh-worksheet/stroke-data/catalog-starter-[0-9a-f]+\.json$')
BACKUP = {'format':'edu-week-backup','version':1,'subjects':{
    'zh':{'text':'山水日月','largeStrokes':False,'readings':[{'char':'山','zhuyin':'ㄕㄢ'}, {'char':'水','zhuyin':'ㄕㄨㄟˇ'}, {'char':'日','zhuyin':''}, {'char':'月','zhuyin':''}]},
    'en':{'version':1,'materials':[{'word':'cat','hint':'貓'}, {'word':'sun','hint':'太陽'}], 'order':[0,1], 'seed':42,'shuffled':False,'count':2}}}

def pdf_check(data):
    pdf = PdfReader(BytesIO(data))
    assert pdf.pages
    for p in pdf.pages:
        assert abs(float(p.mediabox.width)-595.28)<1 and abs(float(p.mediabox.height)-841.89)<1
        assert p.cropbox == p.mediabox, 'PDF crop box differs from media box'
    return len(pdf.pages)

def check_public_worksheet_fallback(browser, base):
    with browser.new_context(service_workers='block', locale='zh-TW', accept_downloads=True, viewport={'width':390,'height':844}) as ctx:
        ctx.route(STARTER_ASSET, lambda route: route.abort())
        page = ctx.new_page()
        for suffix in ('', '?local=1'):
            assert page.goto(base + '/zh-worksheet/index.html' + suffix).status == 200
            expect(page.get_by_role('heading', name='自訂國字練習紙')).to_be_visible()
            expect(page.locator('#characters')).to_be_visible()
            expect(page.locator('#onboardingModal')).to_be_hidden()
            expect(page.locator('#smartCard')).to_be_hidden()
            assert 'NaN' not in page.locator('body').inner_text()
        page.evaluate("window.storageManager.updateSettings({ pinnedLesson: 4 })")
        words = page.locator('#characters')
        words.fill('天地草花風木')
        page.locator('#generateBtn').click()
        expect(page.get_by_role('alert').filter(has_text='筆順載入未完成')).to_be_visible(timeout=16000)
        expect(words).to_have_value('天地草花風木')
        expect(page.locator('#sheets-container .sheet-page')).to_have_count(0)
        ctx.unroute(STARTER_ASSET)
        page.locator('#generateBtn').click()
        expect(page.locator('#sheets-container .sheet-page')).to_have_count(1, timeout=16000)
        assert page.evaluate("window.storageManager.getSettings().pinnedLesson") == 4
        with page.expect_download(timeout=40000) as output:
            page.locator('#worksheetPdf').click()
        assert pdf_check(output.value.path().read_bytes()) == 1
        return True


def check_stroke_catalog_retry(browser, base):
    with browser.new_context(service_workers='block', locale='zh-TW') as ctx:
        ctx.route(STARTER_ASSET, lambda route: route.abort())
        shell = ctx.new_page()
        shell.goto(base + '/tools/chinese-worksheet/')
        generate = shell.locator('#zh-generate')
        words = shell.locator('#zh-input')
        words.fill('行、木、雨')
        shell.locator('.zh-readings summary').click()
        reading = shell.get_by_label('第 1 字 行 的注音')
        reading.fill('ㄏㄤˊ')
        generate.click()
        expect(shell.locator('.zh-status')).to_contain_text('已保留輸入與注音')
        expect(words).to_have_value('行、木、雨')
        expect(reading).to_have_value('ㄏㄤˊ')
        expect(shell.locator('#zh-download')).to_be_disabled()
        ctx.unroute(STARTER_ASSET)
        generate.click()
        expect(shell.locator('#zh-download')).to_be_enabled()
        engine = shell.frame_locator('.zh-engine')
        steps = engine.locator('#sheets-container .sec-strokes').nth(1)
        expect(steps.locator('.stroke-step')).to_have_count(4)
        assert engine.locator("body").evaluate(
            "(body) => !Object.hasOwn(body.ownerDocument.defaultView.VERIFIED_TW_STROKES.characters, '鬱')")
        supplement = []
        shell.on('request', lambda request: supplement.append(urlsplit(request.url).path)
                 if '/stroke-data/catalog-' in request.url else None)
        words.fill('天、地、草、花、風')
        generate.click()
        expect(shell.locator('#zh-download')).to_be_enabled(timeout=18000)
        all_steps = engine.locator('#sheets-container .sec-strokes').evaluate_all(
            "(nodes) => nodes.slice(0,5).map(node => node.querySelectorAll('.stroke-step').length)")
        assert all_steps == [4,6,10,8,9], all_steps
        assert any('/catalog-common-' in name for name in supplement), supplement
        assert not any('/catalog-reference-' in name for name in supplement), supplement
        words.fill('鬱')
        generate.click()
        expect(shell.locator('#zh-download')).to_be_enabled()
        count = engine.locator("body").evaluate(
            "(body) => body.ownerDocument.defaultView.WORKSHEET_STROKE_INDEX.counts['鬱']")
        assert count >= 20
        expect(engine.locator('#sheets-container .sec-strokes').first.locator('.stroke-step')).to_have_count(count)
        return True


def check_indexed_stroke_packs(browser, base):
    with browser.new_context(service_workers='block', locale='zh-TW') as ctx:
        page = ctx.new_page()
        requests = []
        page.on('request', lambda request: requests.append(request.url)
                if '/stroke-data/catalog-' in request.url and request.url.endswith('.json') else None)
        page.goto(base + '/zh-worksheet/index.html')
        page.wait_for_function('() => window.prepareWorksheetStrokes && window.WORKSHEET_STROKE_INDEX.locations')
        page.evaluate("window.prepareWorksheetStrokes('山木水')")
        requests.clear()
        expected = page.evaluate("""() => {
          const i = window.WORKSHEET_STROKE_INDEX;
          return [...new Set(Array.from('山木土水火').filter(c => !Object.hasOwn(window.VERIFIED_TW_STROKES.characters, c))
            .map(c => { const [g, n] = i.locations[c]; return new URL(i.groups[g][n][0], location.href).href; }))];
        }""")
        assert expected, 'Five-character example must exercise supplemental packs'
        failed_url = expected[-1]
        ctx.route(failed_url, lambda route: route.abort())
        outcome = page.evaluate("""async () => {
          const calls = await Promise.allSettled([window.prepareWorksheetStrokes('山木土水火'),
                                                   window.prepareWorksheetStrokes('山木土水火')]);
          return calls.map(x => x.status);
        }""")
        assert outcome == ['rejected', 'rejected'], outcome
        assert sorted(requests) == sorted(expected), (requests, expected)
        assert all(not urlsplit(url).query for url in requests)
        ctx.unroute(failed_url)
        requests.clear()
        page.evaluate("window.prepareWorksheetStrokes('山木土水火')")
        assert requests == [failed_url], requests
        requests.clear()
        page.evaluate("window.prepareWorksheetStrokes('山木土水火')")
        assert not requests, requests
        assert page.evaluate("Array.from('山木土水火').every(c => Object.hasOwn(window.VERIFIED_TW_STROKES.characters, c))")
        return True


def check_stroke_pack_order_and_limit(browser, base):
    with browser.new_context(locale='zh-TW') as ctx:
        page = ctx.new_page()
        page.goto(base + '/zh-worksheet/index.html')
        page.wait_for_function('() => window.prepareWorksheetStrokes && window.WORKSHEET_STROKE_INDEX.locations')
        result = page.evaluate("""async () => {
          const i = window.WORKSHEET_STROKE_INDEX;
          await window.prepareWorksheetStrokes(i.starter);
          const chosen = new Map();
          for (const [char, [group, part]] of Object.entries(i.locations)) {
            if (group === 'reference' && part < 8 && !chosen.has(part)) chosen.set(part, char);
          }
          const numbers = [...chosen.keys()].sort((a, b) => a - b);
          const forward = numbers.map(n => chosen.get(n)).join('');
          const reverse = [...forward].reverse().join('');
          const expected = numbers.map(n => new URL(i.groups.reference[n][0], location.href).href);
          const original = window.fetch;
          const started = [];
          let active = 0, maximum = 0;
          window.fetch = async (...args) => {
            started.push(new URL(args[0], location.href).href);
            maximum = Math.max(maximum, ++active);
            try {
              await new Promise(resolve => setTimeout(resolve, 50));
              return await original(...args);
            } finally { active--; }
          };
          try {
            await Promise.all([window.prepareWorksheetStrokes(reverse + forward),
                               window.prepareWorksheetStrokes(forward)]);
          } finally { window.fetch = original; }
          return {expected, started, maximum};
        }""")
        assert len(result['expected']) == 8, result
        assert result['started'] == result['expected'], result
        assert result['maximum'] == 4, result
        return True


def run(base, channel):
    errors, outbound, result = [], [], {'routes':[], 'pdf_pages':{}, 'reading':{}}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel=None if channel == 'chromium' else channel)
        ctx = browser.new_context(accept_downloads=True, locale='zh-TW', viewport={'width':375,'height':812})
        def guard(route):
            if urlsplit(route.request.url).netloc != urlsplit(base).netloc:
                outbound.append(route.request.url); route.abort()
            elif urlsplit(route.request.url).path == '/zh-worksheet/stroke-data/verified-tw.js':
                errors.append('Page requested the original blocking stroke catalog')
                route.abort()
            else: route.continue_()
        ctx.route('**/*', guard)
        page = ctx.new_page()
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('response', lambda r: errors.append(f'{r.status} {r.url}') if r.status >= 400 else None)
        for route in ROUTES:
            response = page.goto(base+route)
            assert response.status == 200, route
            page.locator('main h1').first.wait_for()
            page.reload()
            assert page.locator('main h1').count(), route
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), route
            result['routes'].append(route)
        # Public SEO metadata must be self-consistent; private workbench stays unindexed.
        page.goto(base+'/')
        canonical=page.locator('link[rel=canonical]').get_attribute('href')
        assert canonical and page.locator('meta[name=robots]').get_attribute('content').lower().startswith('index')
        origin=canonical.rstrip('/')
        with urlopen(base+'/sitemap.xml') as response:
            sitemap=ElementTree.fromstring(response.read())
        locations={e.text for e in sitemap.findall('{http://www.sitemaps.org/schemas/sitemap/0.9}url/{http://www.sitemaps.org/schemas/sitemap/0.9}loc')}
        for route in ROUTES:
            if route == '/workbench/': continue
            assert origin+route in locations, (route,locations)
            page.goto(base+route)
            assert page.locator('link[rel=canonical]').get_attribute('href') == origin+route
            assert page.locator('meta[name=robots]').get_attribute('content').lower().startswith('index')
        page.goto(base+'/workbench/')
        assert 'noindex' in page.locator('meta[name=robots]').get_attribute('content').lower()
        assert origin+'/workbench/' not in locations
        page.goto(base+'/')
        hrefs=set(page.locator('a[href]').evaluate_all('(es)=>es.map(e=>e.getAttribute("href"))'))
        result['external_hrefs']=sorted(h for h in hrefs if h.startswith(('http:','https:','mailto:')))
        assert {'/account/#support', '/privacy/',
                'https://apps.apple.com/tw/app/id6797821317'} <= hrefs, 'Home must keep its support, privacy and App Store links'
        page.goto(base+'/app/')
        app_hrefs=set(page.locator('a[href]').evaluate_all('(es)=>es.map(e=>e.getAttribute("href"))'))
        expected_hrefs={'https://gavin0099.github.io/english-vocab-trainer/',
            'https://gavin0099.github.io/english-vocab-trainer/support.html',
            'https://gavin0099.github.io/english-vocab-trainer/privacy.html',
            'https://apps.apple.com/tw/app/id6797821317'}
        assert expected_hrefs <= app_hrefs
        result['preserved_app_hrefs']=sorted(expected_hrefs)
        for route in ROUTES[1:-1]:
            if route == '/tools/english-flashcards/':
                continue  # Cards remain a secondary choice on the dictation page.
            assert any(urlsplit(href).path == route for href in hrefs), f'Missing home entry: {route}'
        page.goto(base+'/tools/english-dictation/')
        assert page.locator('a[href^="/tools/english-flashcards/"]').count() >= 1
        result['home_tool_links'] = True
        result['sitemap_entries']=len(locations)
        page.goto(base+'/tools/chinese-worksheet/')
        expect(page.locator('#zh-generate')).to_be_disabled()
        page.locator('#zh-input').fill('山、木、行')
        expect(page.locator('#zh-generate')).to_be_enabled(timeout=30000)
        page.locator('.zh-readings summary').click()
        page.get_by_label('第 3 字 行 的注音').fill('ㄏㄤˊ')
        page.locator('#zh-generate').click()
        try:
            expect(page.locator('#zh-download')).to_be_enabled(timeout=10000)
        except AssertionError as exc:
            raise AssertionError(f'Chinese generation failed; errors={errors}; outbound={outbound}; body={page.locator("body").inner_text()[-1800:]}') from exc
        with page.expect_download(timeout=45000) as download: page.locator('#zh-download').click()
        result['pdf_pages']['chinese_download'] = pdf_check(Path(download.value.path()).read_bytes())
        third = page.frame_locator('.zh-engine').locator('#sheets-container .zhuyin-box').nth(2)
        assert re.sub(r'\s+', '', third.inner_text()) == 'ㄏㄤˊ'
        result['worksheet_zhuyin'] = True
        for slug in ('dictation','spelling'):
            page.goto(base+'/tools/english-'+slug+'/')
            page.locator('#dictation-input').fill('cat | 貓\nsun | 太陽')
            page.locator('#dictation-generate').click()
            if slug == 'dictation': page.locator('[data-dictation-role="both"]').check()
            page.locator('[data-sheet]').first.wait_for()
            data=page.pdf(format='A4',prefer_css_page_size=True,print_background=True)
            pages=PdfReader(BytesIO(data)).pages
            assert 'cat' in (pages[-1].extract_text() or '') and 'sun' in (pages[-1].extract_text() or '')
            if slug=='dictation': assert 'cat' not in (pages[0].extract_text() or '')
            result['pdf_pages'][slug]=pdf_check(data)
        page.goto(base+'/tools/english-dictation/')
        page.locator('#dictation-input').fill('vocabulary\nget ready for school\nschool bus\nsun')
        page.locator('#dictation-question-count').fill('3')
        page.locator('#dictation-random').check()
        page.locator('#dictation-generate').click()
        page.locator('[data-dictation-role="both"]').check()
        answers = page.locator('.dictation-answer')
        order = answers.all_text_contents()
        assert len(order) == 3
        assert page.locator('[data-sheet="child"] .dictation-number').all_text_contents() == (
            page.locator('[data-sheet="parent"] .dictation-number').all_text_contents()
        )
        page.locator('[data-save]').click()
        expect(page.locator('.week-status')).to_contain_text('已保留教材')
        page.goto(base+'/tools/english-dictation/?resume=1')
        page.locator('[data-dictation-role="both"]').check()
        assert answers.all_text_contents() == order
        assert page.locator('[data-sheet="child"] .dictation-line').count() == 3
        result['dictation_replay'] = True
        page.goto(base+'/tools/chinese-exam/')
        page.locator('#words').fill('晴天 ㄑㄧㄥˊ ㄊㄧㄢ\n學校 ㄒㄩㄝˊ ㄒㄧㄠˋ')
        # Exercise the button where the mobile bar appears when the textarea loses focus.
        page.locator('#generate').evaluate('el => window.scrollTo({top: window.scrollY + el.getBoundingClientRect().top + el.offsetHeight / 2 - (window.innerHeight - 25), behavior: "instant"})')
        page.locator('#generate').click()
        expect(page.locator('.question')).to_have_count(2)
        assert all(not s.strip() for s in page.locator('.character').all_text_contents())
        for role in ('child','answers'):
            page.locator('#'+role).click()
            if role=='answers': assert '晴' in page.locator('#pages').inner_text()
            result['pdf_pages']['exam_'+role]=pdf_check(page.pdf(prefer_css_page_size=True,print_background=True))
        for kind, targets in [('zhuyin', 4), ('mixed', 2)]:
            page.locator('#type').select_option(kind)
            page.locator('#generate').click()
            page.locator('#child').click()
            assert page.locator('.question .reading').all_text_contents().count('＿＿＿') == targets
            assert page.locator('.question .character').all_text_contents().count('　') == 4 - targets
        result['exam_modes'] = True
        page.goto(base+'/tools/english-flashcards/')
        page.locator('#dictation-input').fill('school bus | 校車\nsun | 太陽')
        page.locator('#dictation-generate').click()
        assert page.locator('.word-card').count()==2
        data=page.pdf(prefer_css_page_size=True,print_background=True)
        assert 'school bus' in PdfReader(BytesIO(data)).pages[0].extract_text()
        result['pdf_pages']['cards']=pdf_check(data)
        page.goto(base+'/reading/library/')
        cards=page.locator('.lesson-card')
        expected_reading=page.evaluate('() => readingLessons.length + 1')
        assert expected_reading >= 24
        expect(cards).to_have_count(expected_reading)
        links=cards.locator('a')
        assert all(name.strip() for name in links.all_text_contents()), 'Reading links require accessible names'
        links.first.focus()
        assert links.first.evaluate('(el)=>document.activeElement===el')
        urls=links.evaluate_all('(es)=>es.map(e=>e.href)')
        assert len(urls)==expected_reading and len(set(urls))==expected_reading
        page.locator('[data-band="low"]').click()
        for name in ('故事','科學','生活資訊'):
            page.locator(f'[data-genre-filter="{name}"]').click()
            assert page.locator('.lesson-card:visible').count() >= 4
        page.locator('[data-band="middle"]').click()
        assert page.locator('.lesson-card:visible').count() > 0
        for url in urls[:12]:
            page.goto(url)
            assert page.locator('#story-passages p').count()==4
            for mode in ('student','parent'):
                page.goto(url+('&' if '?' in url else '?')+'print='+mode)
                page.locator('#print-button').wait_for()
                page.emulate_media(media='print')
                assert pdf_check(page.pdf(format='A4',prefer_css_page_size=True,print_background=True)) >= 1
                page.emulate_media(media='screen')
        page.goto(urls[0])
        lesson=page.evaluate('() => ({questions})')
        page.locator('#story-next').click(); page.locator('#story-questions').click()
        q=page.locator('#question-1')
        q.locator('input').nth((lesson['questions'][0]['correct']+1)%3).check()
        q.locator('[data-check]').click(); expect(q.locator('.feedback')).to_contain_text('再想一想')
        q.locator('[data-reveal]').click(); expect(page.locator('#story-clue')).to_contain_text(lesson['questions'][0]['evidence'])
        page.locator('#return-question').click()
        q.locator('input').nth(lesson['questions'][0]['correct']).check()
        q.locator('[data-check]').click(); expect(q.locator('.feedback')).to_contain_text('找到了')
        result['reading']={'lesson_links':expected_reading,'filters':3,'print_pdfs':24,'sample_hint_and_correct':True}
        page.goto(base+'/workbench/')
        page.evaluate("localStorage.clear(); localStorage.setItem('r11-unrelated-synthetic','keep')")
        page.reload()
        page.locator('.unified-header a[href="/account/"]').click()
        details=page.locator('details').filter(has=page.locator('[data-import]'))
        if not details.evaluate('(el)=>el.open'): details.locator('summary').click()
        page.locator('[data-import]').set_input_files({'name':'synthetic.json','mimeType':'application/json','buffer':json.dumps(BACKUP,ensure_ascii=False).encode()})
        expect(page.locator('[data-preview]')).to_be_visible()
        assert page.evaluate("localStorage.getItem('edu-week-v2')") is None
        page.locator('[data-confirm]').click()
        page.wait_for_function("() => !!localStorage.getItem('edu-week-v2')")
        saved=page.evaluate("JSON.parse(localStorage.getItem('edu-week-v2'))")
        assert {k:v['recipe'] for k,v in saved['subjects'].items()} == BACKUP['subjects']
        assert page.evaluate("localStorage.getItem('r11-unrelated-synthetic')")=='keep'
        result['synthetic_v1_migration']=True
        with page.expect_download() as exported:
            page.locator('[data-export]').click()
        assert json.loads(exported.value.path().read_bytes()) == BACKUP
        page.locator('.unified-header a[href="/workbench/"]').click()
        page.get_by_role('link', name=re.compile('接續國語')).click()
        expect(page.locator('#zh-input')).to_have_value(BACKUP['subjects']['zh']['text'])
        page.goto(base+'/workbench/')
        page.get_by_role('link', name=re.compile('接續英文')).click()
        expect(page.locator('#dictation-input')).to_have_value('cat | 貓\nsun | 太陽')
        result['workbench_roundtrip'] = True
        page.goto(base+'/')
        page.evaluate("Promise.race([navigator.serviceWorker.ready, new Promise((_, reject) => setTimeout(() => reject(new Error('SW timeout')), 10000))])")
        registrations = page.evaluate("navigator.serviceWorker.getRegistrations().then(rs => rs.map(r => r.active && r.active.scriptURL))")
        assert registrations == [base + '/sw.js'], registrations
        cached = page.evaluate("caches.keys().then(async names => (await Promise.all(names.map(async n => (await (await caches.open(n)).keys()).map(r => new URL(r.url).pathname)))).flat())")
        family_guard = page.evaluate("!!document.querySelector('script[src=\"/account/family-bootstrap.js\"]')")
        assert not [p for p in cached if (p.startswith(('/account', '/workbench', '/english-trial', '/beta', '/api/')) or p in ('/sync.html', '/lesson-catalog.js')) and not (family_guard and p == '/account/family-bootstrap.js')]
        if family_guard: assert '/account/family-bootstrap.js' in cached
        result['service_worker_registrations']=registrations
        result['browser']={'channel':channel,'version':browser.version,'viewport':'375x812 emulated, not hardware'}
        result['errors']=errors; result['external_requests']=outbound
        assert not errors and not outbound, (errors,outbound)
        ctx.close()
        result['stroke_catalog_missing_part_and_retry'] = check_stroke_catalog_retry(browser, base)
        result['stroke_catalog_indexed_packs'] = check_indexed_stroke_packs(browser, base)
        result['stroke_catalog_pack_order_and_limit'] = check_stroke_pack_order_and_limit(browser, base)
        result['public_worksheet_fallback'] = check_public_worksheet_fallback(browser, base)
        browser.close()
    return result

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    source=parser.add_mutually_exclusive_group(required=True)
    source.add_argument('--directory',type=Path); source.add_argument('--base')
    parser.add_argument('--receipt',type=Path,required=True)
    parser.add_argument('--channel',choices=['chrome','msedge','chromium'],default='chrome')
    args=parser.parse_args(); server=None
    if args.directory:
        directory=args.directory.resolve(); receipt=args.receipt.resolve()
        guard = directory / 'account/family-bootstrap.js'
        if guard.is_file():
            assert hashlib.sha256(guard.read_bytes()).hexdigest() == 'f403824af591c196d0e2f7b26c596d38619b6459a447ecedf196551ad8fb3c39'
            assert '/account/family-bootstrap.js' in (directory / 'sw.js').read_text(encoding='utf-8')
        if receipt.is_relative_to(directory): parser.error('receipt must be outside public directory')
        with socket.socket() as sock: sock.bind(('127.0.0.1',0)); port=sock.getsockname()[1]
        forbidden={'cloudConfig.local.mjs','firebaseConfig.js','service-worker.js','sw.js','week.json'}
        found=[str(p.relative_to(directory)) for p in directory.rglob('*') if p.is_file() and ((p.name in forbidden and p.relative_to(directory).as_posix() != 'sw.js') or '.git' in p.parts or 'evidence' in p.parts)]
        if found: raise AssertionError(f'Private or service-worker files exposed: {found}')
        base=f'http://127.0.0.1:{port}'
        server=subprocess.Popen([sys.executable,'-m','http.server',str(port),'--bind','127.0.0.1','--directory',str(directory)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        for _ in range(100):
            try:
                with urlopen(base,timeout=1): break
            except OSError: time.sleep(.1)
        else: raise RuntimeError('server did not start')
    else:
        base=args.base.rstrip('/')
        if urlsplit(base).hostname not in ('localhost','127.0.0.1','::1'): parser.error('--base must be loopback')
    result={'base':base,'status':'failed'}
    try:
        result.update(run(base,args.channel)); result['status']='passed'
    except Exception as exc:
        result['failure']=repr(exc); raise
    finally:
        args.receipt.parent.mkdir(parents=True,exist_ok=True)
        args.receipt.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
        if server: server.terminate(); server.wait(timeout=10)
    print(json.dumps(result,ensure_ascii=False,indent=2))
if __name__=='__main__': main()
