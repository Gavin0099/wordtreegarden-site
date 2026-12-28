"""產生考卷 applies a ticked lesson first; a failed lesson picker offers a reload. Synthetic data only.

Usage: python tests/exam_apply_selected_lesson.py <hub> chrome|chromium|webkit
"""
import sys
import traceback
from contextlib import contextmanager
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from funnel_steps import INIT
from lesson_last_choice import CATALOG, EXAM, FIXTURE_IDENTITY, catalog_source, use_catalog
from r11ux_curriculum_private_helper import loopback
from ux300_cur_picker import restrict_to_loopback

NONE_YET = '請先輸入詞語，或從課本選課。'
PICKER_FAILED = '教材選擇器無法載入，仍可直接輸入詞語。'
OWN_WORDS = '晴天 ㄑㄧㄥˊ ㄊㄧㄢ'
DB, FALLBACK = '**/zh-worksheet/db_core.js', '**/phonetic-fallback.js'
expect.set_options(timeout=8000)


class Exam:
    def __init__(self, context, base):
        self.page = context.new_page()
        self.base = base
        self.errors, self.dialogs, self.answers, self.held = [], [], [], []
        self.page.on('pageerror', lambda error: self.errors.append(str(error)))
        self.page.on('dialog', self.dialog)
        self.words = self.page.locator('#words')
        self.sheets = self.page.locator('#pages .sheet')
        self.status = self.page.locator('#status')

    def dialog(self, dialog):
        self.dialogs.append(dialog.message)
        # An unplanned dialog is dismissed and fails the dialog count.
        dialog.accept() if self.answers and self.answers.pop(0) else dialog.dismiss()

    def open(self, picker=True):
        self.page.goto(self.base + EXAM, wait_until='domcontentloaded')
        if picker:
            self.ready()

    def ready(self):
        expect(self.page.locator('#exam-picker [data-field=publisher] option', has_text='康軒')).to_have_count(1)

    def choose(self, *numbers):
        self.ready()
        picker = self.page.locator('#exam-picker')
        # An applied lesson collapses the picker behind its summary card.
        if picker.is_hidden():
            self.page.get_by_role('button', name='修改選課').click()
        picker.locator('[data-field=publisher]').select_option('康軒')
        picker.locator('[data-field=grade]').select_option('1')
        boxes = picker.locator('[data-list] input')
        for index in range(boxes.count()):
            box = boxes.nth(index)
            box.set_checked(int(box.get_attribute('value')) in numbers)

    def generate(self):
        self.page.locator('#generate').click()

    def apply(self):
        self.page.locator('#exam-picker [data-apply]').click()

    def events(self, name, key=None):
        return self.page.evaluate('([name, key]) => funnelEvents.filter(e => e.name === name).map(e => key ? e.props[key] : 1)',
                                  [name, key])

    def wait_event(self, name, count=1):
        self.page.wait_for_function('([name, count]) => funnelEvents.filter(e => e.name === name).length >= count',
                                    arg=[name, count])

    def paper(self):
        expect(self.sheets).to_have_count(1)
        self.page.locator('#answers').click()
        return ''.join(self.sheets.locator('.character').all_inner_texts())

    def hold(self):
        self.page.route(DB, lambda route: self.held.append(route))

    def release(self):
        expect(self.page.locator("script[src$='/db_core.js']")).to_have_count(1)
        assert len(self.held) == 1, len(self.held)
        self.held.pop().continue_()


@contextmanager
def exam(browser, base, source):
    with browser.new_context(service_workers='block', viewport={'width': 390, 'height': 844}) as context:
        outside = restrict_to_loopback(context, base)
        context.add_init_script(INIT)
        use_catalog(context, source)
        run = Exam(context, base)
        yield run
        assert not run.errors, run.errors
        assert not outside, outside


def lesson_applies(new):
    with new() as t:
        t.open()
        t.choose(1)
        t.generate()
        assert t.paper() == '竹'
        expect(t.words).to_have_value('竹 ㄓㄨˊ')
        assert t.dialogs == []
        assert t.events('lesson_apply', 'outcome') == ['applied']
        assert t.events('tool_generate') == [1]


def own_words(new):
    with new() as t:
        t.open()
        t.words.fill(OWN_WORDS)
        t.choose(1)
        t.generate()
        assert t.paper() == '晴天'
        expect(t.words).to_have_value(OWN_WORDS)
        assert len(t.dialogs) == 1 and '第 1 課' in t.dialogs[0] and '取消' in t.dialogs[0], t.dialogs
        t.generate()
        assert t.paper() == '晴天' and len(t.dialogs) == 1, t.dialogs
        assert t.events('lesson_apply') == []
    with new() as t:
        t.open()
        t.words.fill(OWN_WORDS)
        t.choose(1)
        t.answers = [True]
        t.generate()
        assert t.paper() == '竹' and len(t.dialogs) == 1, t.dialogs
        expect(t.words).to_have_value('竹 ㄓㄨˊ')


def nothing_selected(new):
    with new() as t:
        t.open()
        t.generate()
        expect(t.status).to_have_text(NONE_YET)
        expect(t.sheets).to_have_count(0)
        assert t.dialogs == [] and t.events('generate_blocked', 'reason') == ['empty']


def readings_fail(new):
    with new() as t:
        for pattern in (DB, FALLBACK):
            t.page.route(pattern, lambda route: route.abort())
        t.open()
        t.choose(1)
        for attempt in (1, 2):
            t.generate()
            t.wait_event('generate_blocked', attempt)
            expect(t.status).to_contain_text('注音資料載入失敗')
            expect(t.status).to_contain_text('網路')
            expect(t.sheets).to_have_count(0)
        assert t.events('generate_blocked', 'reason') == ['load_failed'] * 2
        for pattern in (DB, FALLBACK):
            t.page.unroute(pattern)
        t.generate()
        assert t.paper() == '竹'
        expect(t.words).to_have_value('竹 ㄓㄨˊ')
        assert t.dialogs == []
    with new() as t:
        t.page.route('**/lesson-catalog.js', lambda route: route.abort())
        t.open(picker=False)
        expect(t.page.locator('#exam-picker [data-field=publisher]')).to_be_attached()
        t.generate()
        expect(t.status).to_have_text(NONE_YET)
        expect(t.sheets).to_have_count(0)


def identity_changes(new):
    for change in (['child', 'child-b'], ['invalid', 'child-a'], ['local', None]):
        with new() as t:
            t.hold()
            t.open()
            t.page.evaluate(FIXTURE_IDENTITY)
            t.page.evaluate("useFixtureIdentity('child', 'child-a')")
            t.choose(1)
            t.generate()
            expect(t.status).to_contain_text('正在帶入所選課次')
            t.page.evaluate('args => useFixtureIdentity(...args)', change)
            t.release()
            t.wait_event('lesson_apply')
            t.wait_event('generate_blocked')
            expect(t.sheets).to_have_count(0)
            assert '竹' not in t.words.input_value(), change
            assert '竹' not in t.page.locator('#pages').inner_text(), change
            assert t.events('tool_generate') == [], change


def typed_meanwhile(new):
    with new() as t:
        t.hold()
        t.open()
        t.choose(1)
        t.generate()
        expect(t.status).to_contain_text('正在帶入所選課次')
        t.words.fill(OWN_WORDS)
        t.release()
        t.wait_event('generate_blocked')
        expect(t.words).to_have_value(OWN_WORDS)
        expect(t.sheets).to_have_count(0)
        expect(t.status).to_have_attribute('data-tone', 'error')
        expect(t.status).to_have_text('內容或課次已變更，請再按一次「產生考卷」。')
        assert t.events('tool_generate') == []


def double_press(new):
    with new() as t:
        t.hold()
        t.open()
        t.choose(1)
        t.generate()
        t.generate()
        t.release()
        assert t.paper() == '竹'
        assert t.events('lesson_apply', 'outcome') == ['applied']
        assert t.events('tool_generate') == [1]
        assert t.events('generate_blocked') == []


def apply_then_generate(new):
    with new() as t:
        t.hold()
        t.open()
        t.words.fill(OWN_WORDS)
        t.choose(1)
        t.answers = [True]
        t.apply()
        t.generate()
        expect(t.status).to_contain_text('正在帶入所選課次')
        t.release()
        assert t.paper() == '竹'
        assert len(t.dialogs) == 1, t.dialogs
        assert t.events('lesson_apply', 'outcome') == ['applied']
        assert t.events('tool_generate') == [1]


def after_apply(new):
    with new() as t:
        t.open()
        t.choose(1)
        t.apply()
        expect(t.words).to_have_value('竹 ㄓㄨˊ')
        t.words.fill(OWN_WORDS)
        t.generate()
        assert t.paper() == '晴天' and t.dialogs == [], t.dialogs
        expect(t.words).to_have_value(OWN_WORDS)
    with new() as t:
        t.open()
        t.choose(1)
        t.apply()
        expect(t.words).to_have_value('竹 ㄓㄨˊ')
        t.choose(2)
        t.generate()
        expect(t.words).to_have_value('米 ㄇㄧˇ')
        assert t.paper() == '米' and t.dialogs == [], t.dialogs


def picker_fails(new, channel):
    for script in ('**/lesson-picker.js', '**/zh-worksheet/learningData.js'):
        for way in ('reload', 'again'):
            with new() as t:
                blocked = [True]
                t.page.route(script, lambda route: route.abort() if blocked else route.fallback())
                t.open(picker=False)
                reload = t.status.get_by_role('button', name='重新整理頁面')
                expect(reload).to_be_visible()
                expect(t.status).to_contain_text(PICKER_FAILED)
                assert reload.get_attribute('type') == 'button'
                t.words.fill(OWN_WORDS)
                expect(reload).to_be_visible()
                blocked.clear()
                recovered = False
                if way == 'again':
                    t.page.locator('[data-source=textbook]').first.click()
                    # Shares the page's own attempt: only newer Chrome requests a failed module again.
                    recovered = t.page.evaluate("import('/lesson-picker.js').then(() => true, () => false)")
                    assert recovered or channel != 'chrome', script
                if not recovered:
                    expect(t.status).to_contain_text(PICKER_FAILED)
                    with t.page.expect_navigation():
                        reload.click()
                    t.ready()
                    expect(t.words).to_have_value(OWN_WORDS)
                else:
                    t.ready()
                    expect(reload).to_have_count(0)
                    expect(t.status).not_to_contain_text(PICKER_FAILED)
                    expect(t.words).to_have_value(OWN_WORDS)
                t.choose(1)
                expect(t.page.locator('#exam-picker [data-apply]')).to_be_enabled()
    with new() as t:
        t.page.route('**/lesson-picker.js', lambda route: route.abort())
        t.open(picker=False)
        expect(t.status).to_contain_text(PICKER_FAILED)
        t.words.fill(OWN_WORDS)
        t.generate()
        assert t.paper() == '晴天' and t.dialogs == []


def main():
    site, channel = Path(sys.argv[1]).resolve(), sys.argv[2]
    source = catalog_source(site, CATALOG)
    failed = []
    with loopback(site) as base, sync_playwright() as p:
        browser = p.webkit.launch() if channel == 'webkit' else p.chromium.launch(
            channel=None if channel == 'chromium' else channel)
        new = lambda: exam(browser, base, source)
        cases = [lesson_applies, own_words, nothing_selected, readings_fail, identity_changes,
                 typed_meanwhile, double_press, apply_then_generate, after_apply,
                 lambda new: picker_fails(new, channel)]
        for number, case in enumerate(cases, 1):
            try:
                case(new)
                print(f'PASS case {number}', flush=True)
            except Exception:
                failed.append(number)
                print(f'FAIL case {number}\n{traceback.format_exc(limit=-3)}', flush=True)
        browser.close()
    if failed:
        sys.exit(f'FAIL cases {failed}')
    print(f'PASS exam apply selected lesson ({channel})')


if __name__ == '__main__':
    main()
