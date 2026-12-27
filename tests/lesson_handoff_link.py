"""Two-device practice links using only synthetic catalogs, identity and analytics."""
import json
import re
import sys
from base64 import urlsafe_b64encode
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright
from lesson_last_choice import (
    CATALOG, EXAM, FIXTURE_IDENTITY, GUEST, WORKSHEET, apply, catalog_source, choose,
    open_picker, raw_records, use_catalog,
)
from r11ux_curriculum_private_helper import loopback
from ux300_cur_picker import restrict_to_loopback

WORKSHEET_VERSION = '0123456789abcdef' * 4


def context(browser, base, source, *, mobile=False):
    session = browser.new_context(
        service_workers='block', viewport={'width': 390 if mobile else 1280, 'height': 780},
        is_mobile=mobile, has_touch=mobile,
    )
    restrict_to_loopback(session, base)
    use_catalog(session, source)
    return session


def captured_share(session, mode):
    native = '(data) => { window.shared.push(data.url); return Promise.resolve(); }'
    clipboard = '(value) => { window.shared.push(value); return Promise.resolve(); }'
    denied = '() => Promise.reject(new Error("test clipboard denied"))'
    session.add_init_script(f"""window.shared = [];
      Object.defineProperty(navigator, 'share', {{value: {native if mode == 'native' else 'undefined'}}});
      Object.defineProperty(navigator.clipboard, 'writeText', {{value: {clipboard if mode == 'copy' else denied}}});""")


def receive(page, base, path, link):
    url = urlsplit(link)
    assert url.path == path and url.fragment
    page.goto(base + path + '?' + url.query + '#' + url.fragment)
    card = page.locator('[data-lesson-handoff]')
    expect(card).to_contain_text('要使用這份練習嗎？')
    expect(card).to_contain_text('康軒 115 學年度 1 年級上・第 1、2 課')
    assert urlsplit(page.url).fragment == ''
    return card


def share_button(page):
    return page.get_by_role('button', name='傳到電腦', exact=True)


def exam_round_trip(browser, base, source):
    with context(browser, base, source, mobile=True) as sender:
        captured_share(sender, 'copy')
        page = sender.new_page()
        page.goto(base + EXAM)
        canonical = page.locator('[rel=canonical]').get_attribute('href')
        page.evaluate(FIXTURE_IDENTITY)
        page.evaluate("useFixtureIdentity('child', 'synthetic-sender')")
        choose(page, [1, 2], 'both')
        apply(page)
        page.locator('#type').select_option('mixed')
        page.locator('#generate').click()
        expect(page.locator('#pages .question')).to_have_count(4)
        page.emulate_media(media='print')
        student = page.locator('#pages .question').all_inner_texts()
        student_sheet = page.locator('#pages .sheet').all_inner_texts()
        page.emulate_media(media='screen')
        page.locator('#answers').click()
        share_button(page).click()
        expect(page.get_by_text('已複製連結，請在電腦上開啟。')).to_be_visible()
        link, = page.evaluate('shared')
        shared = parse_qs(urlsplit(link).fragment)
        # The arrangement of a mixed paper is drawn at random and travels with the link.
        assert re.fullmatch(r'family-exam-v1\.[1-9]\d{0,3}', shared.pop('seed')[0]), link
        assert shared == {
            'practice': ['1'], 'tool': ['exam'], 'pub': ['kang-xuan'], 'year': ['115'],
            'grade': ['1'], 'term': ['1'], 'edition': ['v.synthetic-ret-02-a'], 'lessons': ['1.2'],
            'kind': ['both'], 'type': ['mixed'], 'count': ['4'], 'answers': ['1'],
        }
        assert set(parse_qs(urlsplit(link).query)) == {
            'openExternalBrowser', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content',
        }
        assert page.locator('[rel=canonical]').get_attribute('href') == canonical
        assert share_button(page).bounding_box()['height'] >= 44
        assert page.evaluate('document.documentElement.scrollWidth <= 390')
        assert page.evaluate("wtgTrack.buffer.some(e => e.name === 'share_click' && e.props.outcome === 'copied')")

    for child in (None, 'synthetic-receiver'):
        with context(browser, base, source) as receiver:
            page = receiver.new_page()
            if child:
                page.add_init_script(f"({FIXTURE_IDENTITY})(); useFixtureIdentity('child', '{child}')")
            card = receive(page, base, EXAM, link)
            expect(page.locator('#words')).to_have_value('')
            expect(page.locator('#pages .sheet')).to_have_count(0)
            card.get_by_role('button', name='使用這份').click()
            expect(page.locator('#type')).to_have_value('mixed')
            page.locator('#generate').click()
            expect(page.locator('#answers')).to_have_attribute('aria-pressed', 'true')
            page.locator('#child').click()
            page.emulate_media(media='print')
            questions = page.locator('#pages .question').all_inner_texts()
            sheets = page.locator('#pages .sheet').all_inner_texts()
            assert questions == student, (student, questions)
            assert sheets == student_sheet, (student_sheet, sheets)
            expect(card).to_be_hidden()
            scope = page.evaluate("JSON.parse(sessionStorage.getItem('edu-lesson-draft-v1-exam')).scope")
            assert (json.loads(scope)[-1] if scope else None) == child
    return link


def worksheet_round_trip(browser, base, source):
    with context(browser, base, source, mobile=True) as sender:
        captured_share(sender, 'manual')
        page = sender.new_page()
        page.goto(base + WORKSHEET)
        expect(page.locator('[data-source=custom]')).to_have_attribute('aria-pressed', 'true')
        open_picker(page)
        choose(page, [1, 2], 'both')
        apply(page)
        page.locator('#zh-grid').select_option('square')
        page.locator('#zh-paper').select_option('b5')
        page.locator('#zh-show-zhuyin').uncheck()
        share_button(page).click()
        manual = page.locator('.lesson-summary input[aria-label="練習連結"]')
        expect(manual).to_be_visible()
        link = manual.input_value()
        code = urlsafe_b64encode(bytes.fromhex(WORKSHEET_VERSION)).decode('ascii').rstrip('=')
        assert parse_qs(urlsplit(link).fragment)['edition'] == ['h.' + code]
        assert page.evaluate('document.documentElement.scrollWidth <= 390')
    with context(browser, base, source) as receiver:
        page = receiver.new_page()
        card = receive(page, base, WORKSHEET, link)
        expect(page.locator('#zh-input')).to_have_value('')
        card.get_by_role('button', name='不用').click()
        expect(card).to_be_hidden()
        expect(page.locator('#zh-input')).to_have_value('')
        card = receive(page, base, WORKSHEET, link)
        card.get_by_role('button', name='使用這份').click()
        expect(page.locator('#zh-input')).to_have_value('竹松米石')
        expect(page.locator('#zh-grid')).to_have_value('square')
        expect(page.locator('#zh-paper')).to_have_value('b5')
        expect(page.locator('#zh-show-zhuyin')).not_to_be_checked()
        expect(share_button(page)).to_be_visible()
        page.reload()
        expect(page.locator('#zh-input')).to_have_value('竹松米石')
        expect(page.locator('#zh-paper')).to_have_value('b5')
    return link


def rejection_and_drafts(browser, base, site, source, link):
    fragment = urlsplit(link).fragment
    with context(browser, base, source, mobile=True) as receiver:
        page = receiver.new_page()
        for bad in (fragment + '&child=synthetic-private', fragment + '&kind=writing',
                    fragment.replace('tool=exam', 'tool=worksheet'),
                    fragment.replace('lessons=1.2', 'lessons=2.1'),
                    fragment.replace('kind=both', 'kind=%FF'), fragment + '&x=' + 'x' * 385):
            page.goto(base + EXAM + '#' + bad)
            expect(page.locator('[data-lesson-handoff]')).to_have_text('練習連結的格式不正確，已忽略。')
            expect(page.locator('#words')).to_have_value('')
            assert not urlsplit(page.url).fragment
            assert page.evaluate('document.documentElement.scrollWidth <= 390')
        for stale in (fragment.replace('ret-02-a', 'ret-02-z'), fragment.replace('lessons=1.2', 'lessons=1.9'),
                      fragment.replace('count=4', 'count=5')):
            page.goto(base + EXAM + '#' + stale)
            expect(page.locator('[data-lesson-handoff]')).to_contain_text('教材版本或課次已變更')
            expect(page.locator('#words')).to_have_value('')
            assert not urlsplit(page.url).fragment
        page.goto(base + EXAM)
        page.locator('#words').fill('草稿')
        card = receive(page, base, EXAM, link)
        # A new navigation with the same tab's stored draft must restore it before offering the link.
        expect(page.locator('#words')).to_have_value('草稿')
        assert page.evaluate('document.documentElement.scrollWidth <= 390')
        assert card.get_by_role('button', name='使用這份').bounding_box()['height'] >= 44
        card.get_by_role('button', name='使用這份').click()
        expect(card).to_contain_text('已保留目前草稿')
        expect(page.locator('#words')).to_have_value('草稿')

    removed = {**CATALOG, 'editions': [{**CATALOG['editions'][0], 'lessons': CATALOG['editions'][0]['lessons'][:1]}]}
    with context(browser, base, catalog_source(site, removed)) as receiver:
        page = receiver.new_page()
        page.goto(base + EXAM + '#' + fragment)
        expect(page.locator('[data-lesson-handoff]')).to_contain_text('教材版本或課次已變更')
        expect(page.locator('#words')).to_have_value('')

    with context(browser, base, source) as receiver:
        page = receiver.new_page()
        page.goto(base + EXAM)
        page.get_by_role('button', name='文章情境練習', exact=True).click()
        page.locator('#ctx-targets-input').fill('合成目標')
        page.get_by_role('button', name='字詞練習', exact=True).click()
        card = receive(page, base, EXAM, link)
        card.get_by_role('button', name='使用這份').click()
        expect(page.locator('#words')).not_to_have_value('')
        page.get_by_role('button', name='文章情境練習', exact=True).click()
        expect(page.locator('#ctx-targets-input')).to_have_value('合成目標')


def private_and_default_worksheet(browser, base, site, source, link):
    with context(browser, base, source) as sender:
        captured_share(sender, 'native')
        page = sender.new_page()
        page.goto(base + WORKSHEET)
        open_picker(page)
        choose(page, [1])
        apply(page)
        share_button(page).click()
        page.wait_for_function('() => shared.length === 1')
        record = raw_records(page)[GUEST]
        page.close()

        page = sender.new_page()
        page.goto(base + WORKSHEET)
        expect(page.locator('[data-source=textbook]')).to_have_attribute('aria-pressed', 'true')
        expect(page.get_by_role('button', name='接續上次')).to_be_visible()
        expect(page.locator('#zh-input')).to_have_value('')
        page.locator('[data-source=custom]').click()
        page.locator('#zh-input').fill('合成草稿')
        page.reload()
        expect(page.locator('#zh-input')).to_have_value('合成草稿')
        expect(page.locator('[data-source=custom]')).to_have_attribute('aria-pressed', 'true')
        expect(page.get_by_text('自備教材無法用連結傳送，可用教材分享檔')).to_be_visible()
        expect(share_button(page)).to_have_count(0)

        page.evaluate("""localStorage.setItem('edu-r11p-parent-lessons-v1', JSON.stringify([{
          publisher:'翰林', academicYear:110, grade:4, semester:2, number:7, writing:'鳥', recognition:''
        }])); dispatchEvent(new StorageEvent('storage',{key:'edu-r11p-parent-lessons-v1'}));""")
        open_picker(page)
        choose(page, [7], publisher='翰林')
        page.once('dialog', lambda dialog: dialog.accept())
        apply(page)
        expect(page.locator('.lesson-summary')).to_contain_text('自備教材無法用連結傳送，可用教材分享檔')
        expect(share_button(page)).to_have_count(0)
        assert page.evaluate('shared') == []
        page.close()

        page = sender.new_page()
        card = receive(page, base, WORKSHEET, link)
        expect(page.locator('[data-source=custom]')).to_have_attribute('aria-pressed', 'true')
        card.get_by_role('button', name='不用').click()
        expect(page.locator('#zh-input')).to_have_value('')

    delayed = catalog_source(site, CATALOG, delay=True)
    with context(browser, base, delayed) as receiver:
        receiver.add_init_script(f"""window.catalogBarrier = new Promise(resolve => window.releaseCatalog = resolve);
          localStorage.setItem({json.dumps(GUEST)}, {json.dumps(record)});""")
        page = receiver.new_page()
        page.goto(base + WORKSHEET)
        page.locator('#zh-input').fill('自選內容')
        page.evaluate('releaseCatalog()')
        expect(page.locator('#zh-count')).to_contain_text('4 / 4,000')
        expect(page.locator('[data-source=custom]')).to_have_attribute('aria-pressed', 'true')


def analytics_and_referrer(browser, base, site, source, link):
    with context(browser, base, source) as session:
        session.add_init_script('window.handoffBarrier = new Promise(resolve => window.releaseHandoff = resolve)')
        handoff = (site / 'lesson-handoff.js').read_text(encoding='utf-8')
        session.route('**/lesson-handoff.js', lambda route: route.fulfill(
            content_type='text/javascript', body='await window.handoffBarrier;\n' + handoff))
        ga4 = (site / 'ga4.js').read_text(encoding='utf-8')
        ga4 = ga4.replace("const HOST = 'wordtreegarden.com';", "const HOST = location.hostname;")
        ga4 = re.sub(r"const MEASUREMENT_ID = 'G-[A-Z0-9]+';", "const MEASUREMENT_ID = 'G-TEST12345';", ga4)
        session.route('**/ga4.js', lambda route: route.fulfill(content_type='text/javascript', body=ga4))
        session.route('https://www.googletagmanager.com/**', lambda route: route.fulfill(
            content_type='text/javascript', body=''))
        page = session.new_page()
        with page.expect_request('https://www.googletagmanager.com/**'):
            page.goto(link, wait_until='commit')
        assert urlsplit(page.url).fragment
        # The browser sends this request while its address bar still has the fragment.
        with page.expect_request('**/exam.css?handoff-referrer') as request:
            page.evaluate("fetch('/exam.css?handoff-referrer')")
        expect(page.locator('meta[name=referrer]')).to_have_attribute('content', 'no-referrer')
        assert 'referer' not in request.value.all_headers()
        page.evaluate("wtgTrack('share_click', {route:'chinese_exam', outcome:'copied'})")
        events = page.evaluate('wtgTrack.buffer')
        assert [event['name'] for event in events] == ['pageview', 'share_click']
        assert all(event['path'] == EXAM for event in events)
        layer = page.evaluate('JSON.parse(JSON.stringify(dataLayer.map(a => Array.from(a))))')
        hits = [entry for entry in layer if entry[0] == 'event']
        assert [entry[1] for entry in hits] == ['page_view', 'share_click']
        assert urlsplit(hits[0][2]['page_location']).path == EXAM
        assert all(marker not in json.dumps([events, layer]) for marker in ('#', 'practice=', 'synthetic-ret-02-a'))
        page.evaluate('releaseHandoff()')
        expect(page.locator('[data-lesson-handoff]')).to_contain_text('要使用這份練習嗎？')
        assert not urlsplit(page.url).fragment


def main():
    site = Path(sys.argv[1]).resolve()
    channel = sys.argv[2] if len(sys.argv) > 2 else 'chromium'
    source = catalog_source(site, CATALOG)
    worksheet_source = catalog_source(site, {**CATALOG, 'version': WORKSHEET_VERSION})
    with loopback(site) as base, sync_playwright() as playwright:
        browser = playwright.chromium.launch(**({'channel': channel} if channel != 'chromium' else {}))
        exam_link = exam_round_trip(browser, base, source)
        worksheet_link = worksheet_round_trip(browser, base, worksheet_source)
        rejection_and_drafts(browser, base, site, source, exam_link)
        private_and_default_worksheet(browser, base, site, worksheet_source, worksheet_link)
        analytics_and_referrer(browser, base, site, source, exam_link)
        browser.close()
    print('PASS lesson handoff: device and child isolation, print order, drafts, link validation, worksheet default, GA4 and referrer')


if __name__ == '__main__':
    main()
