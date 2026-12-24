"""Cross-device, calendar and family boundaries on the real lesson tool pages."""
import json
import re
import sys
import traceback
from datetime import datetime, timezone
from functools import partial
from pathlib import Path
from time import perf_counter
from urllib.parse import parse_qsl, unquote, urlsplit

from playwright.sync_api import expect, sync_playwright
from lesson_handoff_link import captured_share, context, share_button
from lesson_last_choice import (
    CATALOG, EXAM, FIXTURE_IDENTITY, GUEST, PREFIX, WORKSHEET, apply, catalog_source,
    choose, open_picker, raw_records, selected,
)
from r11ux_curriculum_private_helper import loopback

CHILD_A = 'synthetic-boundary-child-a'
CHILD_B = 'synthetic-boundary-child-b'
OWNER = 'synthetic-owner'
FAMILY = 'synthetic-family'
SESSION = 'synthetic-session'
BANNER = '[data-last-choice]'
EXAM_DRAFT = 'edu-lesson-draft-v1-exam'
PRACTICE_TITLE = '要使用這份練習嗎？'
WORDS = '#words'
WORKSHEET_TEXT = '#zh-input'
LAST = '上次：康軒 115 學年度 1 年級上・第 1 課'
EXAM_QUERY = ('openExternalBrowser=1&utm_source=site_share&utm_medium=share_button'
              '&utm_campaign=share&utm_content=chinese_exam')
EXAM_FRAGMENT = ('practice=1&tool=exam&pub=kang-xuan&year=115&grade=1&term=1&edition=v.synthetic-ret-02-a'
                 '&lessons=1&kind=both&type=zhuyin&count=2&answers=0&seed=family-exam-v1')
WORKSHEET_OPTIONS = {'#zh-grid': 'mi', '#zh-paper': 'b5',
                     '#zh-show-zhuyin': False, '#zh-large-strokes': True}
PRIVATE_MARKERS = (OWNER, FAMILY, SESSION, CHILD_A, CHILD_B, '合成名字不得儲存',
                   '合成甲', '竹', '松', '露', '合成作答')
LONG_STROKE_CATALOG = {**CATALOG, 'editions': [{**CATALOG['editions'][0], 'lessons': [
    {**CATALOG['editions'][0]['lessons'][0], 'writing': '露'}, CATALOG['editions'][0]['lessons'][1],
]}]}


def invalid_records(browser, base, source):
    record = dict(version=1, publisher='康軒', academicYear=115, grade=1, semester=1,
                  editionId='included:[115,"康軒",1,1,"synthetic-ret-02-a"]',
                  catalogId='synthetic-ret-02-a', lessons=[1], contentKind='writing',
                  savedDate='2026-12-31')
    cases = [
        ('invalid calendar date', dict(savedDate='2026-02-30')),
        ('invalid date syntax', dict(savedDate='2026-2-01')),
        ('duplicate lessons', dict(lessons=[1, 1])),
        ('zero lesson', dict(lessons=[0])),
        ('negative lesson', dict(lessons=[-1])),
        ('fractional lesson', dict(lessons=[1.5])),
        ('empty lessons', dict(lessons=[])),
        ('unknown publisher', dict(publisher='synthetic')),
        ('unknown content kind', dict(contentKind='synthetic')),
        ('edition mismatch', dict(editionId='included:tampered')),
        ('extra field', dict(extra='synthetic')),
        ('year out of range', dict(academicYear=1000)),
    ]
    records = [(name, json.dumps({**record, **change}, ensure_ascii=False)) for name, change in cases]
    records.extend([('oversized record', 'x' * 4097), ('null record', 'null')])
    with context(browser, base, source) as session:
        page = session.new_page()
        fixed_date(page, '2027-01-01')
        page.goto(base + WORKSHEET)
        read_record = "async () => (await import('/lesson-last-choice.js')).readLastLessonChoice()"
        page.evaluate('([k,v]) => localStorage.setItem(k,v)', [GUEST, json.dumps(record)])
        assert page.evaluate(read_record) == record
        for name, raw in records:
            page.evaluate('([k,v]) => localStorage.setItem(k,v)', [GUEST, raw])
            result = page.evaluate(read_record)
            assert result is None, (name, result)
            assert raw_records(page)[GUEST] == raw, name


def fixed_date(page, day):
    # Midday UTC keeps these calendar fixtures deterministic on every runner.
    page.clock.set_fixed_time(datetime.fromisoformat(day + 'T12:00:00').replace(tzinfo=timezone.utc))


def calendar_boundary(browser, base, source, saved_day, opened_days, *, future=False):
    with context(browser, base, source) as session:
        errors = []
        session.on('weberror', lambda error: errors.append(str(error.error)))
        page = session.new_page()
        fixed_date(page, saved_day)
        page.goto(base + WORKSHEET)
        open_picker(page)
        choose(page, [1])
        apply(page)
        saved = raw_records(page)[GUEST]
        assert json.loads(saved)['savedDate'] == saved_day
        page.close()

        for day in opened_days:
            page = session.new_page()
            fixed_date(page, day)
            page.goto(base + EXAM)
            banner = page.locator(BANNER)
            expect(page.locator('[data-field=publisher]')).to_be_visible()
            if future:
                expect(banner).to_be_hidden()
                expect(banner.locator('[data-last-summary]')).to_be_empty()
                choose(page, [2])
                assert selected(page) == [2]
            else:
                expect(banner).to_be_visible()
                # Both fresh same-day visits and later days say 上次, without a relative date.
                expect(banner.locator('[data-last-summary]')).to_have_text(LAST)
                assert selected(page) == []
                banner.get_by_role('button', name='接續上次').click()
                assert selected(page) == [1]
                expect(page.locator(WORDS)).to_have_value('')
            assert raw_records(page)[GUEST] == saved
            page.close()
        assert not errors, errors


def identity(target, child):
    target.add_init_script(f"({FIXTURE_IDENTITY})(); useFixtureIdentity('child', {json.dumps(child)});")


def share_from(page):
    count = page.evaluate('shared.length')
    share_button(page).click()
    page.wait_for_function('count => shared.length === count + 1', arg=count)
    return page.evaluate('shared.at(-1)')


def exam_sender(page, base):
    page.goto(base + EXAM)
    choose(page, [1], 'both')
    apply(page)
    page.locator('#type').select_option('zhuyin')
    page.locator('#generate').click()
    expect(page.locator('#pages .question')).to_have_count(2)


def visit_link(page, link):
    page.goto(link)
    card = page.locator('[data-lesson-handoff]')
    expect(card).to_contain_text(PRACTICE_TITLE)
    expect(card).to_contain_text('第 1 課')
    assert not urlsplit(page.url).fragment, 'handoff fragment remained in the address bar'
    return card


def accept(card):
    card.get_by_role('button', name='使用這份').click()
    expect(card).to_be_empty()


def exam_devices(browser, base, source):
    with context(browser, base, source, mobile=True) as mobile, context(browser, base, source) as desktop:
        captured_share(mobile, 'copy')
        sender, receiver = mobile.new_page(), desktop.new_page()
        exam_sender(sender, base)
        link = share_from(sender)
        assert sender.viewport_size['width'] == 390 and receiver.viewport_size['width'] == 1280
        accept(visit_link(receiver, link))
        expect(receiver.locator(WORDS)).to_have_value(sender.locator(WORDS).input_value())
        words = receiver.locator(WORDS).input_value()
        assert '竹' in words and '松' in words, words
        expect(receiver.locator('#type')).to_have_value('zhuyin')
        receiver.locator('#generate').click()
        expect(receiver.locator('#pages .question')).to_have_count(2)


def guest_exam_link(browser, base, source):
    with context(browser, base, source, mobile=True) as mobile:
        captured_share(mobile, 'copy')
        page = mobile.new_page()
        exam_sender(page, base)
        return share_from(page)


def worksheet_devices(browser, base, source):
    with context(browser, base, source, mobile=True) as mobile, context(browser, base, source) as desktop:
        captured_share(mobile, 'native')
        sender, receiver = mobile.new_page(), desktop.new_page()
        assert sender.viewport_size['width'] == 390 and receiver.viewport_size['width'] == 1280
        sender.goto(base + WORKSHEET)
        open_picker(sender)
        choose(sender, [1], 'both')
        apply(sender)
        expect(sender.locator(WORKSHEET_TEXT)).to_have_value('露松')
        for selector, option in WORKSHEET_OPTIONS.items():
            field = sender.locator(selector)
            if isinstance(option, bool):
                expect(field).to_be_checked(checked=not option)
                field.set_checked(option)
            else:
                assert field.input_value() != option
                field.select_option(option)
        accept(visit_link(receiver, share_from(sender)))
        expect(receiver.locator(WORKSHEET_TEXT)).to_have_value('露松')
        for selector, option in WORKSHEET_OPTIONS.items():
            for page in (sender, receiver):
                if isinstance(option, bool):
                    expect(page.locator(selector)).to_be_checked(checked=option)
                else:
                    expect(page.locator(selector)).to_have_value(option)


def draft(page):
    return page.evaluate('key => sessionStorage.getItem(key)', EXAM_DRAFT)


def repeat_link(browser, base, source, link):
    with context(browser, base, source) as session:
        page = session.new_page()
        accept(visit_link(page, link))
        page.locator(WORDS).fill('合成重開草稿')
        original = draft(page)
        assert original and '合成重開草稿' in original
        card = visit_link(page, link)
        expect(page.locator(WORDS)).to_have_value('合成重開草稿')
        card.get_by_role('button', name='使用這份').click()
        expect(card).to_contain_text('已保留目前草稿')
        expect(page.locator(WORDS)).to_have_value('合成重開草稿')
        assert draft(page) == original


def decline_link(browser, base, source, link):
    with context(browser, base, source) as session:
        page = session.new_page()
        page.goto(base + EXAM)
        expect(page.locator('[data-field=publisher]')).to_be_visible()
        page.locator(WORDS).fill('合成拒絕草稿')
        original = draft(page)
        assert original and '合成拒絕草稿' in original
        card = visit_link(page, link)
        card.get_by_role('button', name='不用').click()
        expect(card).to_be_empty()
        expect(page.locator(WORDS)).to_have_value('合成拒絕草稿')
        assert draft(page) == original
        page.reload()
        expect(page.locator(WORDS)).to_have_value('合成拒絕草稿')
        page.wait_for_load_state('networkidle')
        expect(card).to_be_empty()
        assert not urlsplit(page.url).fragment and draft(page) == original


def history_and_reload(browser, base, source, link):
    with context(browser, base, source) as session:
        page = session.new_page()
        start = base + WORKSHEET
        page.goto(start)
        card = visit_link(page, link)
        clean = link.split('#', 1)[0]
        assert page.url == clean
        accept(card)
        page.go_back()
        assert page.url == start
        page.go_forward()
        assert page.url == clean
        expect(page.locator('[data-field=publisher]')).to_be_visible()
        page.wait_for_load_state('networkidle')
        expect(card).to_be_empty()
        page.reload()
        assert page.url == clean
        expect(page.locator('[data-field=publisher]')).to_be_visible()
        page.wait_for_load_state('networkidle')
        expect(card).to_be_empty()


def late_identity(browser, base, source, link):
    with context(browser, base, source) as session:
        page = session.new_page()
        page.add_init_script(f"""({FIXTURE_IDENTITY})();
          const getIdentity = EduFamilySync.getToolIdentity;
          let initializing = true;
          EduFamilySync.getToolIdentity = () => initializing ? {{status:'initializing'}} : getIdentity();
          EduFamilyLearning.ready = new Promise(resolve => {{
            window.readyAsChild = () => {{
              initializing = false;
              useFixtureIdentity('child', '{CHILD_A}');
              resolve();
            }};
          }});""")
        page.goto(link)
        card = page.locator('[data-lesson-handoff]')
        expect(card).to_have_text('正在核對練習教材…')
        assert not urlsplit(page.url).fragment and raw_records(page) == {} and draft(page) is None
        page.evaluate('readyAsChild()')
        expect(card).to_contain_text(PRACTICE_TITLE)
        assert raw_records(page) == {} and draft(page) is None
        accept(card)
        saved_draft = json.loads(draft(page))
        assert json.loads(saved_draft['scope']) == [OWNER, SESSION, FAMILY, CHILD_A]
        key = PREFIX + 'child:' + json.dumps([OWNER, FAMILY, CHILD_A], separators=(',', ':'))
        records = raw_records(page)
        assert set(records) == {key}, ('accepted lesson must belong to A only', records)
        assert json.loads(records[key])['lessons'] == [1]

        page = session.new_page()
        identity(page, CHILD_A)
        page.add_init_script("""window.beginFixtureLogout = () => {
          const getIdentity = EduFamilySync.getToolIdentity;
          EduFamilySync.getToolIdentity = () => ({status:'signed-out'});
          useFixtureIdentity('guest', null);
          window.finishFixtureLogout = () => {
            EduFamilySync.getToolIdentity = getIdentity;
            useFixtureIdentity('guest', null);
          };
        };""")
        page.goto(base + EXAM)
        banner = page.locator(BANNER)
        expect(banner.locator('[data-last-summary]')).to_have_text(LAST)
        expect(banner).to_be_visible()
        transitions = [f"useFixtureIdentity('child', '{CHILD_B}')", 'beginFixtureLogout()',
                       'finishFixtureLogout()', f"useFixtureIdentity('child', '{CHILD_A}')"]
        for transition in transitions:
            page.evaluate(transition)
            if transition == transitions[-1]:
                expect(banner).to_be_visible()
                page.evaluate('expireFixtureChild()')
            expect(banner).to_be_hidden()
            expect(banner.locator('[data-last-summary]')).to_be_empty()
            expect(page.locator(WORDS)).to_have_value('')
            assert raw_records(page) == records


def switch_on_confirmation(browser, base, source, link):
    with context(browser, base, source) as session:
        identity(session, CHILD_A)
        page = session.new_page()
        card = visit_link(page, link)
        page.evaluate(f"useFixtureIdentity('child', '{CHILD_B}')")
        card.get_by_role('button', name='使用這份').click()
        expect(card.get_by_role('button', name='使用這份')).to_have_count(0)
        expect(page.locator(WORDS)).to_have_value('')
        expect(card).to_contain_text('未能帶入練習')
        expect(page.locator('#type')).to_have_value('character')
        assert draft(page) is None and raw_records(page) == {}


def share_allowlist(browser, base, source):
    guest_link = guest_exam_link(browser, base, source)
    with context(browser, base, source, mobile=True) as family:
        identity(family, CHILD_A)
        captured_share(family, 'native')
        page = family.new_page()
        exam_sender(page, base)
        assert page.evaluate('EduFamilySync.getState().activeChild') == CHILD_A
        assert page.evaluate("JSON.parse(sessionStorage.getItem('edu-family-scope-v1')).owner") == OWNER
        page.get_by_role('button', name='文章情境練習', exact=True).click()
        page.locator('#ctx-targets-input').fill('合成作答')
        page.get_by_role('button', name='字詞練習', exact=True).click()
        family_link = share_from(page)

    for link in (guest_link, family_link):
        parts = urlsplit(link)
        assert parts._replace(query='', fragment='').geturl() == base + EXAM
        assert sorted(parse_qsl(parts.query, strict_parsing=True)) == sorted(parse_qsl(EXAM_QUERY))
        assert sorted(parse_qsl(parts.fragment, strict_parsing=True)) == sorted(parse_qsl(EXAM_FRAGMENT))
        assert all(marker not in unquote(link) for marker in PRIVATE_MARKERS)


def analytics_privacy(browser, base, source, link, *, site):
    with context(browser, base, source) as session:
        identity(session, CHILD_A)
        captured_share(session, 'copy')
        session.add_init_script("""window.dataLayer = [];
          window.capturedGtag = [];
          window.gtag = (...args) => window.capturedGtag.push(args);""")
        # Activate the real adapter on loopback, with a synthetic ID and an inert tag download.
        ga4 = (site / 'ga4.js').read_text(encoding='utf-8')
        ga4 = ga4.replace("const HOST = 'wordtreegarden.com';", 'const HOST = location.hostname;')
        ga4 = re.sub(r"const MEASUREMENT_ID = 'G-[A-Z0-9]+';", "const MEASUREMENT_ID = 'G-TEST12345';", ga4)
        session.route('**/ga4.js', lambda route: route.fulfill(content_type='text/javascript', body=ga4))
        session.route('https://www.googletagmanager.com/gtag/js?*',
                      lambda route: route.fulfill(content_type='text/javascript', body=''))
        # Prepare a real last-choice entry independently of accepting a handoff link.
        page = session.new_page()
        exam_sender(page, base)
        page.close()
        requests = []
        session.on('request', lambda request: requests.append(request))
        page = session.new_page()
        accept(visit_link(page, link))
        share_from(page)
        page.wait_for_load_state('networkidle')
        handoff = collect_analytics(page, base, ['page_view', 'tool_start', 'lesson_apply', 'share_click'], 'link')

        page = session.new_page()
        page.goto(base + EXAM)
        banner = page.locator(BANNER)
        expect(banner.locator('[data-last-summary]')).to_have_text(LAST)
        banner.get_by_role('button', name='接續上次').click()
        assert selected(page) == [1]
        apply(page)
        page.wait_for_load_state('networkidle')
        resumed = collect_analytics(page, base, ['page_view', 'tool_start', 'lesson_apply'], 'resume')

        assert sum(r.is_navigation_request() and urlsplit(r.url).path == EXAM for r in requests) == 2
        assert any(urlsplit(r.url).netloc == 'www.googletagmanager.com' for r in requests)
        markers = (*PRIVATE_MARKERS, '#practice', 'practice=1', 'synthetic-ret-02-a', 'lessons=1',
                   'year=115', '康軒', '第 1 課', '"lessons"', '"editionId"', '"academicYear"')
        observations = [(label, json.dumps(data, ensure_ascii=False)) for label, data in
                        [('handoff events', handoff), ('resume events', resumed)]]
        for request in requests:
            # The address-bar hash is separate from the browser's network request URL.
            observations.extend([('request URL', request.url), ('request body', request.post_data or ''),
                                 ('request referrer', request.all_headers().get('referer', ''))])
        for field, value in observations:
            decoded = unquote(value)
            for marker in markers:
                assert marker not in decoded, (field, marker, decoded)


def collect_analytics(page, base, expected_events, via):
    captured = page.evaluate("""() => JSON.parse(JSON.stringify({layer: dataLayer.map(row => Array.from(row)),
        gtag: capturedGtag, events: wtgTrack.buffer}))""")
    events = [row for row in captured['layer'] if row[0] == 'event']
    assert [row[1] for row in events] == expected_events, events
    assert [row['name'] for row in captured['events']] == [
        'pageview' if name == 'page_view' else name for name in expected_events]
    # Funnel steps may carry only these fixed categories.
    steps = {row[1]: row[2] for row in events}
    assert steps['tool_start'] == {'tool': 'zh_exam', 'via': via}, steps
    assert steps['lesson_apply'] == {'tool': 'zh_exam', 'outcome': 'applied'}, steps
    location = urlsplit(events[0][2]['page_location'])
    assert location._replace(query='').geturl() == base + EXAM
    assert events[0][2]['page_referrer'] == ''
    return captured


def main():
    started = perf_counter()
    if len(sys.argv) not in (2, 3):
        raise SystemExit('Usage: lesson_cross_device_boundaries.py <build> [channel]')
    site = Path(sys.argv[1]).resolve()
    channel = sys.argv[2] if len(sys.argv) > 2 else 'chrome'
    source = catalog_source(site, CATALOG)
    expect.set_options(timeout=3500)
    failures = []
    with loopback(site) as base, sync_playwright() as pw:
        browser = pw.chromium.launch(**({'channel': channel} if channel != 'chromium' else {}))
        # The receiver-only cases use a valid fixture even if a sender regression breaks sharing.
        link = f'{base}{EXAM}?{EXAM_QUERY}#{EXAM_FRAGMENT}'
        cases = [
            ('invalid last-choice records are ignored and preserved', invalid_records, ()),
            ('December 31 to January 1 and same-day reopening', calendar_boundary,
             ('2026-12-31', ['2026-12-31', '2027-01-01'])),
            ('January 31 to February 28', calendar_boundary, ('2027-01-31', ['2027-02-28'])),
            ('clock rollback hides future last choice and leaves record intact',
             partial(calendar_boundary, future=True), ('2027-01-01', ['2026-12-31'])),
            ('390 to 1280 exam link preserves words, zhuyin mode and two questions', exam_devices, ()),
            ('390 to 1280 worksheet link preserves four non-default settings',
             lambda b, origin, _: worksheet_devices(b, origin, catalog_source(site, LONG_STROKE_CATALOG)), ()),
            ('reopening an accepted link preserves the edited draft', repeat_link, (link,)),
            ('declining preserves the draft and stays dismissed after reload', decline_link, (link,)),
            ('accepted link has no fragment or prompt after back, forward and reload', history_and_reload, (link,)),
            ('handoff waits for A and isolates last choice after switch, logout and expiry', late_identity, (link,)),
            ('switching children while the confirmation is visible prevents apply', switch_on_confirmation, (link,)),
            ('guest and signed-in share URLs contain only allowlisted parameters', share_allowlist, ()),
            ('handoff and resume keep practice and identity out of events and requests',
             partial(analytics_privacy, site=site), (link,)),
        ]
        for name, check, args in cases:
            try:
                check(browser, base, source, *args)
            except Exception:
                failures.append(name)
                print(f'FAIL {name}', flush=True)
                traceback.print_exc()
            else:
                print(f'PASS {name}', flush=True)
        browser.close()
    print(f'{len(cases) - len(failures)}/{len(cases)} scenarios in {perf_counter() - started:.1f}s', flush=True)
    return bool(failures)


if __name__ == '__main__':
    sys.exit(main())
