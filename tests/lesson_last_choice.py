"""Cross-day lesson choices on the two public tools. All catalog and identity data are synthetic."""
import json
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from r11ux_curriculum_private_helper import loopback
from ux300_cur_picker import restrict_to_loopback

EXAM = '/tools/chinese-exam/'
WORKSHEET = '/tools/chinese-worksheet/'
PREFIX = 'edu-lesson-last-choice-v1:'
GUEST = PREFIX + 'guest'
CATALOG = {
    'version': 'synthetic-ret-02-a', 'attribution': '合成測試目錄', 'editions': [
        {'publisher': '康軒', 'grade': 1, 'lessons': [
            {'number': 1, 'writing': '竹', 'recognition': '松', 'title': '合成甲', 'reference': '1234567890123'},
            {'number': 2, 'writing': '米', 'recognition': '石', 'title': '合成乙', 'reference': '1234567890124'},
        ]},
        {'publisher': '南一', 'year': 114, 'semester': 2, 'practice': True, 'grade': 2, 'lessons': [
            {'number': 3, 'writing': '星光清風山色明月云海', 'recognition': '', 'title': '合成丙',
             'reference': '1234567890125', 'words': ['星光', '清風', '山色', '明月', '云海']},
        ]},
    ],
}
FIXTURE_IDENTITY = """() => {
  let mode = 'guest', selected = null, preference = null;
  window.EduFamilyLearning = {
    active: () => Boolean(selected), selection: () => selected,
    store: {curriculumPreference: () => preference}
  };
  window.EduFamilySync = {
    getState: () => ({authenticated: mode !== 'guest', enabled: Boolean(selected),
      activeChild: selected?.child, phase: mode === 'guest' ? 'guest' : 'ready'}),
    getToolIdentity: () => mode === 'guest' ? {status:'guest'} : {
      status: mode === 'refresh' ? 'refreshing' : mode === 'invalid' ? 'invalid' : 'valid',
      account:'synthetic-owner', session:'synthetic-session', expires:Date.now()/1000+3600,
      child:selected && {family:selected.family, child:selected.child}
    }
  };
  window.useFixtureIdentity = (next, child, savedPreference = null) => {
    mode = next;
    preference = savedPreference;
    selected = child && {owner:'synthetic-owner', session:'synthetic-session',
      family:'synthetic-family', child, expires:Date.now()/1000+3600, name:'合成名字不得儲存'};
    if (selected) sessionStorage.setItem('edu-family-scope-v1', JSON.stringify(selected));
    else sessionStorage.removeItem('edu-family-scope-v1');
    dispatchEvent(new Event('edu-family-sync-changed'));
  };
  window.expireFixtureChild = () => {
    selected.expires = Date.now()/1000-60;
    sessionStorage.setItem('edu-family-scope-v1', JSON.stringify(selected));
  };
}"""


def field(page, name):
    return page.locator(f'[data-field={name}]')


def selected(page):
    return page.locator('[data-list] input:checked').evaluate_all('boxes => boxes.map(box => Number(box.value))')


def open_picker(page):
    page.locator('[data-source=textbook]').first.click()
    return page.locator('[data-last-choice]')


def choose(page, numbers, kind='writing', publisher='康軒'):
    field(page, 'publisher').select_option(publisher)
    for number in numbers:
        page.locator(f'[data-list] input[value="{number}"]').check()
    page.locator('[data-kind]').select_option(kind)


def apply(page):
    page.locator('[data-apply]').click()
    expect(page.locator('.lesson-summary')).to_contain_text('第')


def raw_records(page):
    return page.evaluate("""prefix => Object.fromEntries(Object.keys(localStorage)
        .filter(k => k.startsWith(prefix)).map(k => [k, localStorage.getItem(k)]))""", PREFIX)


def catalog_source(site, catalog, *, delay=False):
    source = (site / 'lesson-catalog.js').read_text(encoding='utf-8')
    assert source.count('const INCLUDED = null;') == 1
    return ('await window.catalogBarrier;\n' if delay else '') + source.replace(
        'const INCLUDED = null;', 'const INCLUDED = ' + json.dumps(catalog) + ';')


def use_catalog(context, source):
    context.route('**/lesson-catalog.js', lambda route: route.fulfill(content_type='text/javascript', body=source))


def guest_flow(context, base, source):
    use_catalog(context, source)
    page = context.new_page()
    today = datetime.now().astimezone()
    page.clock.set_fixed_time(today - timedelta(days=1))
    page.goto(base + WORKSHEET)
    expect(open_picker(page)).to_be_hidden()
    choose(page, [1, 2], 'both')
    assert raw_records(page) == {}
    apply(page)
    expect(page.locator('#zh-input')).to_have_value('竹松米石')
    record = raw_records(page)[GUEST]
    assert json.loads(record) == {
        'version': 1, 'publisher': '康軒', 'academicYear': 115, 'grade': 1, 'semester': 1,
        'editionId': 'included:[115,"康軒",1,1,"synthetic-ret-02-a"]', 'catalogId': 'synthetic-ret-02-a',
        'lessons': [1, 2], 'contentKind': 'both',
        'savedDate': (today - timedelta(days=1)).astimezone(timezone.utc).date().isoformat(),
    }
    assert all(word not in record for word in ('竹', '松', '米', '石', '合成甲', '合成乙', 'ㄓㄨˊ'))
    page.close()

    for path, editor in ((WORKSHEET, '#zh-input'), (EXAM, '#words')):
        page = context.new_page()
        page.clock.set_fixed_time(today)
        page.goto(base + path)
        assert page.evaluate("!sessionStorage.getItem('edu-lesson-draft-v1-worksheet')")
        banner = open_picker(page)
        expect(banner).to_contain_text('上次：康軒 115 學年度 1 年級上・第 1、2 課')
        expect(banner.locator('[data-last-next]')).to_be_hidden()
        assert selected(page) == []
        assert page.evaluate('document.documentElement.scrollWidth <= 390')
        assert min(banner.locator('button:visible').evaluate_all(
            'buttons => buttons.map(btn => btn.getBoundingClientRect().height)')) >= 44
        banner.get_by_role('button', name='接續上次').click()
        assert [field(page, f).input_value() for f in ('publisher', 'year', 'grade', 'semester', 'edition')] == [
            '康軒', '115', '1', '1', json.loads(record)['editionId']]
        expect(page.locator('[data-kind]')).to_have_value('both')
        assert selected(page) == [1, 2]
        expect(page.locator(editor)).to_have_value('')
        assert raw_records(page)[GUEST] == record
        if path == EXAM:
            apply(page)
            assert page.locator(editor).input_value()
            expect(page.locator('#pages .sheet')).to_have_count(0)
            record = raw_records(page)[GUEST]
            assert json.loads(record)['savedDate'] == today.astimezone(timezone.utc).date().isoformat()
        page.close()

    page = context.new_page()
    page.goto(base + WORKSHEET)
    banner = open_picker(page)
    banner.get_by_role('button', name='重新選擇').click()
    expect(banner).to_be_hidden()
    assert raw_records(page)[GUEST] == record
    choose(page, [1], 'recognition')
    apply(page)
    page.reload()
    expect(page.locator('#zh-input')).to_have_value('松')
    expect(page.locator('[data-last-choice]')).to_be_hidden()
    assert selected(page) == [1]
    page.close()

    use_catalog(context, 'await window.catalogBarrier;\n' + source)
    page = context.new_page()
    page.add_init_script('window.catalogBarrier = new Promise(resolve => window.releaseCatalog = resolve)')
    page.goto(base + WORKSHEET)
    banner = open_picker(page)
    expect(banner).to_be_visible()
    expect(banner.locator('[data-last-resume]')).to_be_disabled()
    before = banner.bounding_box()
    page.evaluate('releaseCatalog()')
    next_lesson = banner.get_by_role('button', name='下一課（第 2 課）')
    expect(next_lesson).to_be_visible()
    assert banner.bounding_box() == before
    assert page.evaluate('document.documentElement.scrollWidth <= 390')
    assert next_lesson.bounding_box()['height'] >= 44
    next_lesson.click()
    assert selected(page) == [2]
    expect(page.locator('[data-kind]')).to_have_value('recognition')
    expect(page.locator('#zh-input')).to_have_value('')
    apply(page)
    page.close()


def identity_flow(context, base, source):
    use_catalog(context, source)
    page = context.new_page()
    page.goto(base + WORKSHEET)
    page.evaluate(FIXTURE_IDENTITY)
    switch = lambda *args: page.evaluate('args => useFixtureIdentity(...args)', list(args))
    switch('child', 'child-a')
    banner = open_picker(page)
    choose(page, [1])
    apply(page)
    a_records = raw_records(page)
    assert len(a_records) == 1
    assert '合成名字不得儲存' not in json.dumps(a_records, ensure_ascii=False)
    switch('child', 'child-b')
    expect(banner).to_be_hidden()
    choose(page, [2])
    apply(page)
    expect(page.locator('#zh-input')).to_have_value('米')
    records = raw_records(page)
    assert len(records) == 2 and all(records[k] == value for k, value in a_records.items())
    switch('guest', None)
    expect(banner).to_be_hidden()
    switch('child', 'child-a')
    expect(banner).to_contain_text('第 1 課')
    switch('refresh', 'child-a')
    expect(banner).to_be_hidden()
    expect(banner.locator('[data-last-summary]')).to_have_text('')
    assert raw_records(page) == records
    switch('invalid', 'child-a')
    expect(banner).to_be_hidden()
    switch('child', 'child-b')
    expect(banner).to_contain_text('第 2 課')
    expect(banner.locator('[data-last-next]')).to_be_hidden()
    page.evaluate('expireFixtureChild()')
    expect(banner).to_be_hidden()
    expect(banner.locator('[data-last-summary]')).to_have_text('')
    assert raw_records(page) == records
    switch('local', None)
    expect(banner).to_be_hidden()
    choose(page, [1], 'recognition')
    apply(page)
    assert json.loads(raw_records(page)[PREFIX + 'signed-in-local:synthetic-owner'])['contentKind'] == 'recognition'
    switch('child', 'child-a', {'publisher': 'kang-xuan', 'year': 115, 'grade': 1, 'semester': 1, 'lesson': 2})
    expect(banner).to_contain_text('第 1 課')
    assert selected(page) == [2]
    banner.get_by_role('button', name='接續上次').click()
    assert selected(page) == [1]
    assert page.evaluate('EduFamilyLearning.store.curriculumPreference().lesson') == 2
    page.close()


def stale_and_unavailable(context, base, site, source):
    page = context.new_page()
    page.goto(base + WORKSHEET)
    # Reuse the guest record created by guest_flow, which ended on lesson 2.
    valid = raw_records(page)[GUEST]
    changed_catalogs = [
        {**CATALOG, 'version': 'synthetic-ret-02-b'},
        {**CATALOG, 'editions': [{**CATALOG['editions'][0], 'lessons': CATALOG['editions'][0]['lessons'][:1]}]},
        {**CATALOG, 'editions': [{**CATALOG['editions'][0], 'lessons': [
            CATALOG['editions'][0]['lessons'][0],
            {**CATALOG['editions'][0]['lessons'][1], 'recognition': ''},
        ]}]},
    ]
    for catalog in changed_catalogs:
        use_catalog(context, catalog_source(site, catalog))
        page.goto(base + WORKSHEET)
        banner = open_picker(page)
        banner.get_by_role('button', name='接續上次').click()
        expect(page.get_by_text('上次的課次已變更，請重新選擇。')).to_be_visible()
        expect(field(page, 'grade')).to_have_value('1')
        assert selected(page) == [] and raw_records(page)[GUEST] == valid
    use_catalog(context, source)
    for invalid in ('{broken', json.dumps({**json.loads(valid), 'version': 99})):
        page.evaluate('([k, v]) => localStorage.setItem(k, v)', [GUEST, invalid])
        page.goto(base + WORKSHEET)
        expect(open_picker(page)).to_be_hidden()
        assert raw_records(page)[GUEST] == invalid
    page.close()

    page = context.new_page()
    page.add_init_script("""Object.defineProperty(window, 'localStorage', {get() {
      throw new DOMException('storage disabled', 'SecurityError');
    }});""")
    page.goto(base + WORKSHEET)
    expect(open_picker(page)).to_be_hidden()
    choose(page, [1])
    apply(page)
    expect(page.locator('#zh-input')).to_have_value('竹')
    page.close()

    page = context.new_page()
    page.add_init_script("""const setItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function(key, value) {
        if (key.startsWith('edu-lesson-last-choice-v1:')) throw new DOMException('full', 'QuotaExceededError');
        return setItem.call(this, key, value);
      };""")
    page.goto(base + WORKSHEET)
    before = raw_records(page)
    open_picker(page)
    choose(page, [1])
    apply(page)
    assert raw_records(page) == before
    page.close()


def sources_and_transfer(context, base):
    page = context.new_page()
    page.goto(base + WORKSHEET)
    open_picker(page)
    choose(page, [3], publisher='南一')
    term = page.locator('[data-garden-list] input').first
    term.check()
    before = raw_records(page)
    apply(page)
    assert raw_records(page) == before
    page.locator('[data-source=textbook]').first.click()
    page.locator('[data-all-words]').click()
    page.once('dialog', lambda dialog: dialog.dismiss())
    page.locator('[data-apply]').click()
    assert raw_records(page) == before
    page.once('dialog', lambda dialog: dialog.accept())
    apply(page)
    raw = raw_records(page)[GUEST]
    assert json.loads(raw)['contentKind'] == 'extension'
    assert all(word not in raw for word in ('星光', '清風', '合成丙'))
    page.close()
    page = context.new_page()
    page.goto(base + WORKSHEET)
    banner = open_picker(page)
    banner.get_by_role('button', name='接續上次').click()
    expect(page.locator('[data-kind]')).to_have_value('extension')
    expect(page.locator('[data-garden-list] input:checked')).to_have_count(5)
    page.evaluate("""async () => {
      const {sendLessonToTool} = await import('/lesson-transfer.js');
      await sendLessonToTool({
        publisher:'康軒', academicYear:115, grade:1, semester:1, catalogId:'synthetic-ret-02-a',
        editionId:'included:[115,"康軒",1,1,"synthetic-ret-02-a"]', sourceType:'textbook',
        contentKind:'writing', lessons:[{number:1,title:'合成甲'}], text:'竹'
      }, 'worksheet');
    }""")
    expect(page.locator('#zh-input')).to_have_value('竹')
    expect(page.locator('[data-last-choice]')).to_be_hidden()
    assert selected(page) == [1] and raw_records(page)[GUEST] == raw
    page.evaluate("""localStorage.setItem('edu-r11p-parent-lessons-v1', JSON.stringify([{
      publisher:'翰林', academicYear:110, grade:4, semester:2, number:7, writing:'鳥', recognition:''
    }])); dispatchEvent(new StorageEvent('storage',{key:'edu-r11p-parent-lessons-v1'}));""")
    open_picker(page)
    choose(page, [7], publisher='翰林')
    page.once('dialog', lambda dialog: dialog.accept())
    apply(page)
    expect(page.locator('#zh-input')).to_have_value('鳥')
    assert raw_records(page)[GUEST] == raw
    page.evaluate('localStorage.clear()')
    page.goto(base + WORKSHEET)
    expect(open_picker(page)).to_be_hidden()
    assert raw_records(page) == {}
    page.close()


def main():
    site = Path(sys.argv[1]).resolve()
    channel = sys.argv[2] if len(sys.argv) > 2 else 'chromium'
    source = catalog_source(site, CATALOG)
    with loopback(site) as base, sync_playwright() as playwright:
        browser = playwright.chromium.launch(**({'channel': channel} if channel != 'chromium' else {}))
        with browser.new_context(service_workers='block', viewport={'width': 390, 'height': 664}) as context:
            restrict_to_loopback(context, base)
            guest_flow(context, base, source)
            stale_and_unavailable(context, base, site, source)
            sources_and_transfer(context, base)
        with browser.new_context(service_workers='block', viewport={'width': 390, 'height': 664}) as context:
            restrict_to_loopback(context, base)
            identity_flow(context, base, source)
        browser.close()
    print('PASS lesson last choice: cross-day, precedence, scope, versions, storage, next and mobile')


if __name__ == '__main__':
    main()
