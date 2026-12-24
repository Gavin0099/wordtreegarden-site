"""Loopback acceptance for phone tool journeys. UA overrides still use Chromium."""
import argparse
from datetime import datetime, timedelta, timezone
import json
import math
from pathlib import Path
import sys
from time import monotonic

from playwright.sync_api import TimeoutError, expect, sync_playwright
from r11ux_curriculum_private_helper import loopback
from retest_exam_e2e import SET_SYNTHETIC_CHILD, install_synthetic_family
from ux300_cur_picker import fixture_catalog

IOS = ('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) '
       'AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1')
AGENTS = {'chrome': None, 'safari': IOS, 'line': IOS + ' Line/15.20.0',
          'facebook': IOS + ' FBAN/FBIOS FBAV/400'}
IN_APP = ('line', 'facebook')
EXAM = '/tools/chinese-exam/'
WORKSHEET = '/tools/chinese-worksheet/'
EXAM_RENDERED = '#pages .sheet h2'
ZH_RENDERED = '.zh-preview-head'


def log(**data):
    print(json.dumps(data, ensure_ascii=False), flush=True)


def metrics(element):
    return element.evaluate("""el => {
      const r = el.getBoundingClientRect(), h = innerHeight;
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return {width:Math.round(r.width), height:Math.round(r.height), top:Math.round(r.top),
        view:r.top >= 0 && r.bottom <= h && el.contains(hit), scroll:Math.round(scrollY),
        enabled:!el.disabled, fixed:!!el.closest('.zh-actions') &&
          getComputedStyle(el.closest('.zh-actions')).position === 'fixed'};
    }""")


def act(element, records, name, *, value=None, navigation=False):
    expect(element).to_be_visible()
    before = metrics(element)
    navigation_scroll = None
    if navigation or value is not None:
        element.scroll_into_view_if_needed()
        if navigation:
            navigation_scroll = element.page.evaluate('Math.round(scrollY)')
    if value is None:
        element.tap()
    else:
        element.select_option(value)
    scroll = None if navigation else element.page.evaluate('Math.round(scrollY)')
    records.append(dict(before, action=name, scroll_after=scroll, navigation_scroll=navigation_scroll))


def add_screen_numbers(records, height):
    for row in records:
        row['screen'] = 1 if row['fixed'] else 1 + max(0, math.floor((row['top'] + row['scroll']) / height))
        assert min(row['width'], row['height']) >= 44, row


def from_home(page, base, path, records):
    page.goto(base + '/', wait_until='load')
    act(page.locator('.mobile-tabbar a[href="/resources/"]'), records, '工具', navigation=True)
    page.wait_for_url(base + '/resources/', wait_until='load')  # Measure links only after styles apply.
    act(page.locator(f'main a[href="{path}"]').first, records, '開啟工具', navigation=True)
    page.wait_for_url(base + path)


def options(picker):
    return picker.locator('[data-field]').evaluate_all(
        """nodes => Object.fromEntries(nodes.map(el => [
          el.dataset.field, el.selectedOptions[0]?.textContent ?? ''
        ]))""")


def pick_textbook(page, path, records, *, real, lesson=1, inspect_missing=False):
    exam = path == EXAM
    picker = page.locator('#exam-picker' if exam else '.zh-picker')
    editor = page.locator('#words' if exam else '#zh-input')
    act(page.locator('[data-source=textbook]'), records, '課本教材')
    publisher = picker.locator('[data-field=publisher]')
    expect(publisher.locator('option', has_text='康軒')).to_have_count(1)
    defaults = options(picker)
    messages = {'初始': picker.locator('[data-status]').inner_text()}
    for field, value in (('publisher', '康軒'), ('year', '115'), ('grade', '1' if real else '2'), ('semester', '1')):
        control = picker.locator(f'[data-field={field}]')
        if control.input_value() != value:
            act(control, records, field, value=value)
            messages[field] = picker.locator('[data-status]').inner_text()
    apply = picker.locator('[data-apply]')
    if inspect_missing:
        expect(apply).to_be_hidden()
        messages['缺課次'] = picker.locator('[data-lessons] legend').inner_text()
        if exam:
            expect(page.locator('#print')).to_be_disabled()
    choice = picker.locator('[data-list] label').filter(
        has=page.locator(f'input[value="{lesson}"]'))
    act(choice, records, f'第 {lesson} 課')
    act(apply, records, '帶入所選生字')
    expect(editor).not_to_have_value('')
    chosen = {'fields': options(picker), 'kind': picker.locator('[data-kind]').input_value(),
              'lesson_count': picker.locator('[data-list] label').count()}
    return defaults, chosen, messages


def context_for(browser, base, height=844, ua=None):
    context = browser.new_context(viewport={'width': 390, 'height': height}, locale='zh-TW',
                                  is_mobile=True, has_touch=True, user_agent=ua,
                                  service_workers='block', reduced_motion='reduce')
    context.route('**/*', lambda route: route.continue_() if route.request.url.startswith(base + '/') else route.abort())
    context.add_init_script('window.print = () => { window.testPrintCalled = true; };')
    # Desktop Chrome can share files; keep these flows on the guide (zh_inapp_share.py covers sharing).
    context.add_init_script("Object.defineProperty(navigator, 'canShare', {value: undefined});")
    context.set_default_timeout(5000)
    return context


def catalog_for(directory, source):
    if source is None:
        return fixture_catalog(directory)
    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
    from include_115_catalog import recover_115

    data = recover_115(source.read_text(encoding='utf-8'))
    script = (directory / 'lesson-catalog.js').read_text(encoding='utf-8')
    return script.replace('const INCLUDED = null;', 'const INCLUDED = ' + json.dumps(data) + ';')


def install_catalog(context, catalog):
    context.route('**/lesson-catalog.js', lambda route: route.fulfill(
        content_type='text/javascript', body=catalog))


def observe_output(page, path, agent, records):
    if path == EXAM:
        act(page.locator('#print'), records, '列印')
        if agent not in IN_APP:
            assert page.evaluate('window.testPrintCalled === true')
            return 'window.print'
    else:
        button = page.locator('#zh-download')
        if agent not in IN_APP:
            with page.expect_download(timeout=10000) as download:
                act(button, records, '下載 PDF')
            assert Path(download.value.path()).read_bytes().startswith(b'%PDF-')
            return '下載 PDF'
        act(button, records, '下載 PDF')
    hint = page.locator('[data-inapp-print-hint]')
    expect(hint).to_be_visible()
    assert not page.evaluate('window.testPrintCalled === true')
    return ' '.join(hint.inner_text().split())


def chinese_flows(page, base, agent, height, real, failures):
    for path in (EXAM, WORKSHEET):
        exam = path == EXAM
        generate = page.locator('#generate' if exam else '#zh-generate')
        editor = page.locator('#words' if exam else '#zh-input')
        output = page.locator('#print' if exam else '#zh-download')
        rendered = page.locator(EXAM_RENDERED if exam else ZH_RENDERED).first
        records = []
        from_home(page, base, path, records)
        initial_generate = metrics(generate)
        if exam:
            act(generate, [], '空白出卷')
            empty = page.locator('#status').inner_text()
            page.evaluate('scrollTo(0,0)')
        else:
            expect(generate).to_be_disabled()
            expect(page.locator('.zh-action-status')).to_have_text('先選課本教材，或輸入生字。')
            empty = page.locator('#zh-problem').inner_text()
        initial, chosen, missing = pick_textbook(
            page, path, records, real=real, inspect_missing=True)
        focus_after_apply = editor.evaluate('el => document.activeElement === el')
        after_apply = metrics(generate)
        settings = (page.locator('#type').input_value() if exam else
                    [page.locator('#zh-grid').input_value(), page.locator('#zh-paper').input_value(),
                     page.locator('#zh-show-zhuyin').is_checked()])
        if exam and not after_apply['view']:
            failures.add('exam-generate: 帶入後看不到產生考卷')
        if not exam and (focus_after_apply or not after_apply['fixed'] or not after_apply['view']):
            failures.add('worksheet-keyboard: 帶入後聚焦輸入框或產生按鈕失去固定位置')
        act(generate, records, '產生')
        expect(output).to_be_enabled(timeout=12000)
        if not exam:
            expect(page.locator('.zh-page-frame')).to_have_count(1)
        try:
            page.wait_for_function("""selector => {
              const el = document.querySelector(selector), r = el?.getBoundingClientRect();
              return r && r.top >= 0 && r.bottom <= innerHeight &&
                el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
            }""", arg=EXAM_RENDERED if exam else ZH_RENDERED, timeout=1600)
        except TimeoutError:
            failures.add(f'{path} 產生後看不到預覽')
        preview = metrics(rendered)
        status = page.locator('#status' if exam else '.zh-action-status').inner_text()
        route = observe_output(page, path, agent, records)
        add_screen_numbers(records, height)
        log(flow=path, ua=agent, height=height, initial=initial, chosen=chosen,
            options=settings, empty=empty, missing=missing, initial_generate=initial_generate,
            focus_after_apply=focus_after_apply, after_apply=after_apply, preview=preview, status=status, output=route,
            actions=records)


def english_flows(page, base):
    for tool, print_button in (('english-dictation', '#dictation-print'),
                               ('english-story-exam', '#story-print')):
        records = []
        from_home(page, base, f'/tools/{tool}/', records)
        if tool == 'english-dictation':
            page.locator('#english-pack option[value="tw-food-1"]').wait_for(state='attached')
            act(page.locator('#english-pack'), records, '選擇字包', value='tw-food-1')
            act(page.locator('#dictation-generate'), records, '產生')
        act(page.locator(print_button), records, '列印')
        assert page.evaluate('window.testPrintCalled === true')
        add_screen_numbers(records, 844)
        log(flow=tool, ua='chrome', actions=records, output='window.print')


def public_catalog_empty(browser, base):
    with context_for(browser, base, height=664) as context:
        page = context.new_page()
        for path in (EXAM, WORKSHEET):
            page.goto(base + path, wait_until='domcontentloaded')
            page.locator('[data-source=textbook]').tap()
            message = page.locator('[data-empty-message]')
            expect(message).to_be_visible()
            expect(message).to_contain_text('未預載出版社字表')
            expect(page.locator('[data-quick-start] summary')).to_be_visible()
            expect(page.locator('[data-empty-custom]')).to_be_visible()
            log(flow='hub-empty', tool=path, message=message.inner_text(), message_geometry=metrics(message))


def select_identity(page, child):
    page.evaluate('window.EduFamilyLearning.ready')
    page.evaluate(SET_SYNTHETIC_CHILD, child)
    page.evaluate("child => import('/lesson-transfer.js').then(m => { if (m.readToolScope().status !== 'valid' || (window.EduFamilyLearning.selection()?.child ?? null) !== child) throw Error('wrong test scope') })", child)


def review(page):
    page.locator('.exam-sources [data-source=review]').tap()
    panel = page.locator('#retest-bank-panel')
    expect(panel).to_be_visible()
    return panel


def bank_rows(page):
    return page.evaluate("""async () => {
      const {toolScopeKey} = await import('/lesson-transfer.js');
      const {readRetestBankResult} = await import('/retest-store.js');
      const bank = readRetestBankResult(toolScopeKey());
      if (!bank.ok) throw Error('Could not read the bank in the active scope');
      return bank.items.map(row => [row.word, row.mastered]);
    }""")


def grade(page, words):
    page.locator('[data-source="custom"]').tap()
    page.locator('#words').fill(words)
    page.locator('#generate').tap()
    page.locator('#answers').tap()
    boxes = page.locator('#retest-panel .retest-item input[type=checkbox]')
    expect(boxes).to_have_count(2)
    boxes.nth(0).check()
    boxes.nth(1).check()
    page.locator('#retest-save-only').tap()
    expect(page.locator('#status')).to_contain_text('加入錯題本')
    panel = review(page)
    expect(panel).to_contain_text(words.split()[0])
    page.locator('#retest-bank-generate').tap()
    page.locator('#answers').tap()
    page.locator('#retest-panel .retest-item input[type=checkbox]').nth(1).check()
    page.locator('#retest-mark-mastered').tap()
    expect(page.locator('#status')).to_contain_text('已將 1 題標記為已熟練')


def revisit(browser, base, catalog, real):
    sessions = [
        (None, '晴天 ㄑㄧㄥˊ ㄊㄧㄢ\n白雲 ㄅㄞˊ ㄩㄣˊ'),
        ('child-a', '太陽 ㄊㄞˋ ㄧㄤˊ\n學校 ㄒㄩㄝˊ ㄒㄧㄠˋ'),
        ('child-b', '花園 ㄏㄨㄚ ㄩㄢˊ\n公園 ㄍㄨㄥ ㄩㄢˊ'),
    ]
    with context_for(browser, base) as context:
        install_synthetic_family(context)
        install_catalog(context, catalog)
        expected = {}
        for child, words in sessions:
            page = context.new_page()
            page.goto(base + EXAM, wait_until='domcontentloaded')
            select_identity(page, child)
            # Each profile grades a different pair so leakage cannot satisfy these assertions.
            assert bank_rows(page) == []
            grade(page, words)
            rows = bank_rows(page)
            assert len(rows) == 2 and sorted(mastered for _, mastered in rows) == [False, True]
            expected[child] = rows
            # Keep a textbook draft as the last action. It should survive a reload, but not a new tab.
            page.goto(base + EXAM, wait_until='domcontentloaded')
            pick_textbook(page, EXAM, [], real=real, lesson=1 if child != 'child-b' else (2 if real else 9))
            text = page.locator('#words').input_value()
            page.locator('#generate').tap()
            expect(page.locator('#print')).to_be_enabled()
            page.reload(wait_until='domcontentloaded')
            expect(page.locator('#words')).to_have_value(text)
            assert bank_rows(page) == rows
            page.goto(base + WORKSHEET, wait_until='domcontentloaded')
            pick_textbook(page, WORKSHEET, [], real=real, lesson=1 if child != 'child-b' else (2 if real else 9))
            text = page.locator('#zh-input').input_value()
            page.locator('#zh-generate').tap()
            expect(page.locator('#zh-download')).to_be_enabled(timeout=12000)
            page.reload(wait_until='domcontentloaded')
            expect(page.locator('#zh-input')).to_have_value(text)
            page.close()

        tomorrow = datetime.now(timezone.utc) + timedelta(days=1)
        for child, _ in sessions:
            page = context.new_page()
            page.clock.set_fixed_time(tomorrow)
            page.goto(base + EXAM, wait_until='domcontentloaded')
            expect(page.locator('#words')).to_have_value('')
            assert page.evaluate('sessionStorage.getItem("edu-family-scope-v1")') is None
            assert abs(page.evaluate('Date.now()') / 1000 - tomorrow.timestamp()) < 1
            select_identity(page, child)
            expect(page.locator('#words')).to_have_value('')
            pick = page.locator('#exam-picker')
            page.locator('[data-source=textbook]').tap()
            expect(pick.locator('[data-field=publisher] option', has_text='康軒')).to_have_count(1)
            expect(pick.locator('[data-list] input:checked')).to_have_count(0)
            panel = review(page)
            assert bank_rows(page) == expected[child]
            for word, mastered in expected[child]:
                item = panel.get_by_text(f'{word}（', exact=False)
                if mastered:
                    expect(item).to_have_count(0)
                else:
                    expect(item).to_be_visible()
            page.reload(wait_until='domcontentloaded')
            assert bank_rows(page) == expected[child]
            page.goto(base + WORKSHEET, wait_until='domcontentloaded')
            expect(page.locator('#zh-input')).to_have_value('')
            page.locator('[data-source=textbook]').tap()
            expect(page.locator('.zh-picker [data-field=publisher] option', has_text='康軒')).to_have_count(1)
            expect(page.locator('.zh-picker [data-list] input:checked')).to_have_count(0)
            log(flow='revisit', identity=child or 'guest', clock='+24h',
                new_tab_lesson={'exam': False, 'worksheet': False},
                same_tab_lesson={'exam': True, 'worksheet': True},
                bank=len(expected[child]), pending=1, mastered=1)
            page.close()


def slow_exam(browser, base, catalog, failures):
    with context_for(browser, base, height=664) as context:
        install_catalog(context, catalog)
        page = context.new_page()
        # Pause the first dictionary load deterministically without delaying the whole test.
        held = []
        page.route('**/zh-worksheet/db_core.js', lambda route: held.append(route))
        page.goto(base + EXAM, wait_until='domcontentloaded')
        page.locator('[data-source=textbook]').tap()
        picker = page.locator('#exam-picker')
        picker.locator('[data-field=publisher]').select_option('康軒')
        grade_field = picker.locator('[data-field=grade]')
        if not grade_field.input_value():
            grade_field.select_option('1')
        picker.locator('[data-list] label').first.tap()
        apply = picker.locator('[data-apply]')
        apply.tap()
        expect(apply).to_be_disabled()
        page.wait_for_function('() => !!document.querySelector("script[src$=\'/db_core.js\']")')
        pending = picker.locator('[data-result]').inner_text()
        pending_view = bool(pending) and metrics(picker.locator('[data-result]'))['view']
        if '注音' not in pending or not pending_view:
            failures.add('exam-loading: 帶入停用時未在原操作區看到注音載入提示')
        log(flow='slow-dictionary', disabled=True, status=pending, in_view=pending_view)
        assert len(held) == 1
        held[0].continue_()
        expect(page.locator('#words')).not_to_have_value('')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('hub', type=Path)
    parser.add_argument('channel', nargs='?', default='chromium')
    parser.add_argument('--catalog', type=Path, help='Local verified 115-1 built catalog, for manual acceptance')
    parser.add_argument('--audit', action='store_true', help='Collect Chinese baseline evidence and report all regressions')
    args = parser.parse_args()
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8')
    start = monotonic()
    catalog = catalog_for(args.hub, args.catalog)
    real = args.catalog is not None
    failures = set()
    with loopback(args.hub) as base, sync_playwright() as pw:
        browser = pw.chromium.launch(**({'channel': args.channel} if args.channel != 'chromium' else {}))
        for agent, height in [('chrome', 664), *((agent, 844) for agent in AGENTS)]:
            with context_for(browser, base, height, AGENTS[agent]) as context:
                install_catalog(context, catalog)
                page = context.new_page()
                chinese_flows(page, base, agent, height, real, failures)
                if agent == 'chrome' and height == 844 and not args.audit:
                    english_flows(page, base)
        slow_exam(browser, base, catalog, failures)
        if not args.audit:
            public_catalog_empty(browser, base)
            revisit(browser, base, catalog, real)
        browser.close()
    elapsed = round(monotonic() - start, 1)
    log(catalog='verified local 115-1' if real else 'synthetic', elapsed_seconds=elapsed,
        failures=sorted(failures))
    assert elapsed < 90, f'{elapsed}s exceeds 90s'
    assert not failures, sorted(failures)


if __name__ == '__main__':
    main()
