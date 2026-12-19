"""Wave 3. Run against a built site, using Chrome and loopback-only fixtures."""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from r11ux_curriculum_private_helper import loopback
from ux300_cur_picker import fixture_catalog, restrict_to_loopback
from ux300_cur_wave2 import send


OUT = Path(__file__).resolve().parents[1] / 'artifacts/ux300-cur/cur09-responsive'
MANAGER = '/workbench/#curriculum-management'
TRANSFER = 'edu-lesson-tool-transfer-v1'
PICKER = {'worksheet': '.zh-picker', 'exam': '#exam-picker'}
EDITOR = {'worksheet': '#zh-input', 'exam': '#words'}
STATUS = {'worksheet': '.zh-source-status', 'exam': '#status'}


def selection(picker, numbers=('9',)):
    for field, value in zip(('publisher', 'year', 'grade', 'semester'), ('康軒', '115', '2', '1')):
        expect(picker.locator(f'[data-field={field}]')).to_have_value(value)
    actual = picker.locator('[data-list] input:checked').evaluate_all('rows => rows.map(row => row.value)')
    assert actual == list(numbers), actual


def returned(page):
    page.go_back()
    manager = page.locator('#curriculum-manager')
    expect(manager.locator('[data-list] input[value="9"]')).to_be_checked()
    selection(manager)
    page.reload()
    expect(manager.locator('[data-list] input[value="9"]')).to_be_checked()
    selection(manager)


def lifecycle(context, base, target):
    page = context.new_page()
    page.add_init_script(f'window.incoming = sessionStorage.getItem("{TRANSFER}")')
    send(page, base, target, 'writing')
    picker, editor = page.locator(PICKER[target]), page.locator(EDITOR[target])
    card = page.locator('.lesson-summary')
    expect(card).to_contain_text('第 9 課｜大象')
    raw = page.evaluate('window.incoming')
    consumed = page.evaluate("sessionStorage.getItem('edu-lesson-transfer-consumed-v2')")
    assert raw and consumed and page.evaluate('k => sessionStorage.getItem(k)', TRANSFER) is None
    edited = '行鬱' if target == 'worksheet' else '木 ㄇㄨˋ'
    editor.fill(edited)
    if target == 'worksheet':
        page.locator('.zh-readings summary').click()
        page.get_by_label('第 1 字 行 的注音').fill('ㄏㄤˊ')
        page.locator('#zh-large-strokes').check()
    else:
        page.locator('#type').select_option('mixed')
    expect(card.get_by_text('已編輯教材')).to_be_visible()
    page.reload()
    expect(card.get_by_text('已編輯教材')).to_be_visible()
    expect(editor).to_have_value(edited)
    expect(picker).to_be_hidden()
    selection(picker)
    if target == 'worksheet':
        expect(page.get_by_label('第 1 字 行 的注音')).to_have_value('ㄏㄤˊ')
        expect(page.locator('#zh-large-strokes')).to_be_checked()
    else:
        expect(page.locator('#type')).to_have_value('mixed')
    assert page.evaluate('window.incoming') is None
    assert page.evaluate("sessionStorage.getItem('edu-lesson-transfer-consumed-v2')") == consumed

    page.locator('button[data-source=custom]').click()
    expect(editor).to_have_value(edited)
    expect(page.locator(STATUS[target])).to_contain_text('保留')
    page.reload()
    expect(editor).to_have_value(edited)
    expect(page.locator('button[data-source=custom]')).to_have_attribute('aria-pressed', 'true')
    page.locator('button[data-source=textbook]').click()
    picker.locator('[data-list] input[value="9"]').uncheck()
    picker.locator('[data-list] input[value="1"]').check()
    page.once('dialog', lambda dialog: dialog.accept())
    picker.locator('[data-apply]').click()
    expect(card).to_contain_text('第 1 課｜樹木')
    page.reload()
    expect(card).to_contain_text('第 1 課｜樹木')
    expect(card.locator('[data-edited]')).to_be_hidden()
    if target == 'worksheet':
        page.locator('.zh-clear').click()
    else:
        editor.fill('')
    expect(card).to_be_empty()
    expect(picker.locator('[data-list] input:checked')).to_have_count(0)
    page.reload()
    expect(picker).to_be_visible()
    expect(editor).to_have_value('')
    assert page.evaluate("t => JSON.parse(sessionStorage.getItem('edu-lesson-draft-v1-' + t)).data", target) == {'cleared': True}
    for reason, msg in [('replay', '已使用'), ('expired', '已過期')]:
        page.evaluate("""([key, raw, reason]) => {
            const record = JSON.parse(raw);
            if (reason === 'expired') record.createdAt = Date.now() - 310000;
            sessionStorage.setItem(key, JSON.stringify(record));
        }""", [TRANSFER, raw, reason])
        page.reload()
        expect(page.locator(STATUS[target])).to_contain_text(msg)
        expect(page.locator(STATUS[target])).to_contain_text('重新選課')
        expect(editor).to_have_value('')
        expect(card).to_be_empty()
        expect(picker).to_be_visible()
    returned(page)
    page.close()


def tabs(context, base, target):
    a, b = context.new_page(), context.new_page()
    for page, text in ((a, '山'), (b, '水')):
        send(page, base, target, 'writing')
        expect(page.locator('.lesson-summary')).to_contain_text('大象')
        page.locator(EDITOR[target]).fill(text)
    for page, text in ((a, '山'), (b, '水')):
        page.reload()
        expect(page.locator(EDITOR[target])).to_have_value(text)
        expect(page.locator('.lesson-summary [data-edited]')).to_be_visible()
        page.close()


def change_lesson(context, base, target):
    page = context.new_page()
    send(page, base, target, 'writing')
    card = page.locator('.lesson-summary')
    expect(card).to_contain_text('第 9 課｜大象')
    editor = page.locator(EDITOR[target])
    text = editor.input_value()
    if target == 'worksheet':
        text = '行' + text
        editor.fill(text)
        page.locator('.zh-readings summary').click()
        reading = page.locator('.zh-reading-list input').first
        reading.fill('ㄏㄤˊ')
    else:
        page.locator('#type').select_option('mixed')

    for keep in (True, False):
        card.get_by_role('link', name='返回教材管理').click()
        expect(page).to_have_url(base + MANAGER)
        manager = page.locator('#curriculum-manager')
        manager.locator('[data-list] input[value="9"]').uncheck()
        manager.locator('[data-list] input[value="1"]').check()
        manager.locator(f'[data-apply="{target}"]').click()
        expect(page).to_have_url(base + f'/tools/chinese-{target}/')
        expect(editor).to_have_value(text)
        apply = card.get_by_role('button', name='套用新教材')
        expect(apply).to_be_visible()
        if keep:
            card.get_by_role('button', name='保留目前草稿').click()
            expect(editor).to_have_value(text)
            expect(card).to_contain_text('第 9 課｜大象')
            if target == 'worksheet':
                expect(reading).to_have_value('ㄏㄤˊ')
                text = '鬱'
                editor.fill(text)
                page.locator('#zh-large-strokes').check()
            else:
                expect(page.locator('#type')).to_have_value('mixed')
                text = '行 ㄏㄤˊ'
                editor.fill(text)
        else:
            if target == 'worksheet':
                expect(page.locator('#zh-large-strokes')).to_be_checked()
            else:
                expect(page.locator('#type')).to_have_value('mixed')
            apply.click()
            expect(card).to_contain_text('第 1 課｜樹木')
            expect(editor).to_have_value('木' if target == 'worksheet' else '木 ㄇㄨˋ')
    # The newly accepted lesson is clean, including the settings carried into it.
    send(page, base, target, 'writing')
    expect(card).to_contain_text('第 9 課｜大象')
    expect(card.get_by_role('button', name='套用新教材')).to_have_count(0)
    # Old tab drafts have no edit flag. Protect their settings even for a V1
    # transfer of the same character, which carries no readings or settings.
    if target == 'worksheet':
        editor.fill('行象')
        page.locator('.zh-readings summary').click()
        reading.fill('ㄏㄤˊ')
    else:
        page.locator('#type').select_option('zhuyin')
    for word in ('象', '水'):
        card.get_by_role('link', name='返回教材管理').click()
        page.evaluate("""([target, word]) => {
            const key = 'edu-lesson-draft-v1-' + target;
            const record = JSON.parse(sessionStorage.getItem(key));
            delete record.data.edited;
            sessionStorage.setItem(key, JSON.stringify(record));
            sessionStorage.setItem('edu-lesson-tool-transfer-v1', JSON.stringify({version:1,
                target, scope:record.scope, text:word, kind:'writing', createdAt:Date.now()}));
        }""", [target, word])
        page.goto(base + f'/tools/chinese-{target}/')
        if word == '象':
            card.get_by_role('button', name='保留目前草稿').click()
            expect(card).to_contain_text('第 9 課｜大象')
            if target == 'worksheet':
                expect(reading).to_have_value('ㄏㄤˊ')
            else:
                expect(page.locator('#type')).to_have_value('zhuyin')
        else:
            card.get_by_role('button', name='套用新教材').click()
            expect(editor).to_have_value('水' if target == 'worksheet' else '水 ㄕㄨㄟˇ')
            expect(page.locator(STATUS[target])).to_contain_text('舊版教材')
            expect(page.locator(PICKER[target])).to_be_visible()
            expect(page.locator(PICKER[target] + ' [data-list] input:checked')).to_have_count(0)
    page.close()


def double_send(context, base):
    page = context.new_page()
    page.goto(base + MANAGER)
    manager = page.locator('#curriculum-manager')
    manager.locator('[data-field=publisher]').select_option('康軒')
    for number in ('1', '9'):
        manager.locator(f'[data-list] input[value="{number}"]').check()
    # Delay only identity readiness so duplicate activation is deterministic.
    page.evaluate("""() => {
        window.EduFamilyLearning = {active:() => false, ready:new Promise(resolve => window.finishSend = resolve)};
        window.EduFamilySync = {getState:() => ({authenticated:false, enabled:false})};
        const button = document.querySelector('[data-apply=worksheet]');
        button.click();
        button.dispatchEvent(new MouseEvent('click', {bubbles:true}));
    }""")
    expect(manager.locator('[data-result]')).to_contain_text('重新選課')
    page.evaluate('finishSend()')
    card = page.locator('.lesson-summary')
    expect(card).to_contain_text('第 1 課｜樹木、第 9 課｜大象')
    assert len(page.evaluate("JSON.parse(sessionStorage.getItem('edu-lesson-transfer-consumed-v2'))")) == 1
    card.get_by_role('link', name='返回教材管理').click()
    expect(manager.locator('[data-list] input:checked')).to_have_count(2)
    selection(manager, ('1', '9'))
    page.close()


def cleared_weekly(context, base):
    page = context.new_page()
    page.goto(base + MANAGER)
    page.evaluate("""() => localStorage.setItem('edu-week-v2', JSON.stringify({version:2, subjects:{
        en:null, zh:{auto:true, recipe:{text:'山', readings:[{char:'山', zhuyin:''}]}}}}))""")
    page.goto(base + '/tools/chinese-worksheet/')
    expect(page.locator('#zh-input')).to_have_value('山')
    page.locator('.zh-clear').click()
    page.reload()
    expect(page.locator('.zh-source-status')).to_contain_text('已清空')
    expect(page.locator('#zh-input')).to_have_value('')
    assert page.evaluate("JSON.parse(localStorage.getItem('edu-week-v2')).subjects.zh.recipe.text") == '山'
    page.evaluate("localStorage.removeItem('edu-week-v2')")
    page.close()


# Use the production readScope, picker and week-save paths. Only identity and
# the family store are fixtures. Record any attempted snapshot write.
FAMILY = """(() => {
  const selection = () => JSON.parse(sessionStorage.getItem('edu-family-scope-v1'));
  const owner = () => sessionStorage.getItem('test-owner');
  window.switchFamily = ([account, child], event = 'edu-family-sync-changed') => {
    if (account) sessionStorage.setItem('test-owner', account);
    else sessionStorage.removeItem('test-owner');
    if (child) sessionStorage.setItem('edu-family-scope-v1', JSON.stringify({
      owner:account, child, family:'family-' + account, session:'session-' + account, expires:Date.now()/1000+3600}));
    else sessionStorage.removeItem('edu-family-scope-v1');
    window.dispatchEvent(new Event(event));
  };
  window.EduFamilySync = {getState:() => ({authenticated:!!owner(), enabled:!!selection(), activeChild:selection()?.child})};
  const bridge = window.EduFamilyLearning = {active:() => !!selection(), selection, store:{
    curriculumPreference:() => {if (owner() !== selection()?.owner) throw Error('unverified'); return null;},
    subjects:() => ({en:null, zh:null}), changeSubjects:async change => {
      change({en:null, zh:null}); sessionStorage.setItem('test-snapshot-written','yes');
    }
  }};
  bridge.ready = import('/lesson-transfer.js').then(({readToolScope}) => { bridge.readToolScope = readToolScope; });
})()"""


def isolation(context, base, target):
    page = context.new_page()
    page.add_init_script(FAMILY)
    page.goto(base + MANAGER)
    for previous, next_scope, event in (
            (['one', 'A'], ['one', 'B'], 'edu-family-sync-changed'),
            (['one', 'A'], [None, None], 'storage'),
            (['one', 'A'], ['two', 'A'], 'pageshow'),
            ([None, None], ['one', 'A'], 'edu-family-scope-change')):
        page.evaluate('scope => switchFamily(scope)', previous)
        send(page, base, target, 'writing')
        card = page.locator('.lesson-summary')
        editor = page.locator(EDITOR[target])
        expect(card).to_contain_text('大象')
        editor.fill('祕密')
        page.reload()
        expect(editor).to_have_value('祕密')
        expect(card.locator('[data-edited]')).to_be_visible()
        if target == 'worksheet' and previous[0]:
            page.locator('#week-panel [data-save]').click()
            expect(page.locator('.week-status')).to_contain_text('限於訪客本機')
            assert page.evaluate("sessionStorage.getItem('test-snapshot-written')") is None
        returned(page)
        page.locator(f'#curriculum-manager [data-apply="{target}"]').click()
        expect(editor).to_have_value('祕密')
        card.get_by_role('button', name='保留目前草稿').click()
        expect(card).to_contain_text('大象')
        editor.fill('祕密')
        page.evaluate('args => switchFamily(...args)', [next_scope, event])
        expect(editor).to_have_value('')
        expect(card).to_be_empty()
        assert page.evaluate("Object.keys(sessionStorage).filter(k => /^edu-lesson-(draft|return)/.test(k))") == []
        page.reload()
        expect(page.locator(PICKER[target])).to_be_visible()
        expect(editor).to_have_value('')
        page.goto(base + MANAGER)
        manager = page.locator('#curriculum-manager')
        expect(manager.locator('[data-field=publisher] option', has_text='康軒')).to_have_count(1)
        expect(manager.locator('[data-field=publisher]')).to_have_value('')
        expect(manager.locator('[data-list] input:checked')).to_have_count(0)
        assert '祕密' not in page.evaluate('JSON.stringify(localStorage)')
    page.close()


def account_scope(context, base):
    page = context.new_page()
    page.add_init_script(FAMILY)
    page.goto(base + '/account/')
    page.evaluate('switchFamily(["one","A"])')
    keys = ['edu-lesson-return-v1', 'edu-lesson-draft-v1-worksheet', 'edu-lesson-draft-v1-exam']
    page.evaluate("""keys => {
        const scope = EduWeek.readScope().value;
        for (const key of keys) sessionStorage.setItem(key, JSON.stringify({scope, data:'A'}));
    }""", keys)
    page.reload()
    assert page.evaluate('keys => keys.every(k => sessionStorage.getItem(k))', keys)
    # The tab still selects child A, but the bridge can no longer verify its owner.
    page.evaluate("""() => {
        sessionStorage.setItem('test-owner', 'two');
        window.dispatchEvent(new Event('storage'));
    }""")
    assert page.evaluate('keys => keys.every(k => sessionStorage.getItem(k) === null)', keys)
    page.close()


def responsive(page, name, buttons, width):
    size = page.evaluate('document.documentElement.scrollWidth')
    assert size <= width == page.evaluate('innerWidth'), (name, width, size)
    for btn in buttons:
        expect(btn).to_be_visible()
        box = btn.bounding_box()
        assert min(box['height'], box['width']) >= 44, (name, width, btn.inner_text(), box)
    if width in (375, 1440):
        anchor = page.locator('.lesson-summary') if name in EDITOR else page.locator('[data-filters]')
        anchor.evaluate("el => el.scrollIntoView({block:'center', behavior:'instant'})")
        page.screenshot(path=OUT / f'{width}-{name}.png', animations='disabled')


def layout(context, base, width):
    page = context.new_page()
    page.set_viewport_size({'width': width, 'height': 850})
    for target in EDITOR:
        send(page, base, target, 'writing')
        card = page.locator('.lesson-summary')
        expect(card).to_contain_text('大象')
        page.reload()
        expect(card).to_contain_text('大象')
        picker = page.locator(PICKER[target])
        expect(picker).to_be_hidden()
        modify = card.get_by_role('button', name='修改選課')
        responsive(page, target, [modify, page.locator('#zh-generate' if target == 'worksheet' else '#generate')], width)
        modify.click()
        selection(picker)
        expect(picker.locator('[data-field=publisher]')).to_be_focused()
        expect(picker.get_by_text('第 9 課｜大象', exact=True).first).to_be_visible()
        responsive(page, target + '-expanded', [picker.locator('[data-apply]')], width)
        returned(page)
        actions = page.locator('#curriculum-manager [data-apply]')
        responsive(page, 'curriculum', [actions.nth(0), actions.nth(1)], width)
    print(f'PASS {width}px curriculum, worksheet and exam, collapsed and expanded, touch targets >=44px')
    page.close()


def empty_catalog(context, base, width):
    page = context.new_page()
    page.set_viewport_size({'width': width, 'height': 850})
    page.route('**/lesson-catalog.js', lambda route: route.continue_())
    for path, selector in [(MANAGER, '#curriculum-manager')] + [
            (f'/tools/chinese-{target}/', picker) for target, picker in PICKER.items()]:
        # Open the worksheet's textbook source explicitly now that direct visits start on custom input.
        page.goto(base + path + ('?source=textbook' if selector == PICKER['worksheet'] else ''))
        picker = page.locator(selector)
        expect(picker.locator('[data-status]' if path == MANAGER else '[data-empty-message]')).to_contain_text(
            '尚無課本字表' if path == MANAGER else '沒有可使用的課本課次')
        expect(picker.locator('[data-field]:visible')).to_have_count(0)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    parser.add_argument('channel', nargs='?', default='chrome')
    args = parser.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    catalog = fixture_catalog(args.directory)
    with loopback(args.directory.resolve()) as base, sync_playwright() as pw:
        browser = pw.chromium.launch(channel=args.channel)
        errors = []
        with browser.new_context(service_workers='block', locale='zh-TW', has_touch=True) as context:
            external = restrict_to_loopback(context, base)
            context.route('**/lesson-catalog.js', lambda r: r.fulfill(content_type='text/javascript', body=catalog))
            context.on('page', lambda page: page.on('pageerror', lambda e: errors.append(str(e))))
            double_send(context, base)
            cleared_weekly(context, base)
            account_scope(context, base)
            for target in EDITOR:
                change_lesson(context, base, target)
                lifecycle(context, base, target)
                tabs(context, base, target)
                isolation(context, base, target)
            for width in (360, 375, 390, 768, 1440):
                layout(context, base, width)
                empty_catalog(context, base, width)
            assert not errors and not external, (errors, external)
        browser.close()
    print('PASS round trips, scoped drafts, replay, independent tabs and family isolation')


if __name__ == '__main__':
    main()
