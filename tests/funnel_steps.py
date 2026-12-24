"""Phone-sized local checks for the three public tool funnel events."""
import argparse
import json
from pathlib import Path
from time import monotonic

from playwright.sync_api import Error, expect, sync_playwright

from lesson_last_choice import CATALOG, EXAM, WORKSHEET, catalog_source, use_catalog
from r11ux_curriculum_private_helper import loopback

STEP_KEYS = {"tool_start": "via", "lesson_apply": "outcome", "generate_blocked": "reason"}
MARKER = "funnelPrivateFixture"
INIT = """
window.funnelEvents = [];
addEventListener('wtg:track', event => window.funnelEvents.push(event.detail));
window.print = () => {};
"""


def captured(page):
    events = page.evaluate("funnelEvents")
    assert MARKER not in json.dumps(events, ensure_ascii=False), events
    for event in events:
        if event["name"] in STEP_KEYS:
            assert set(event["props"]) == {"tool", STEP_KEYS[event["name"]]}, event
            assert "?" not in event["path"] and "#" not in event["path"], event
    return events


def seen(page, name, tool):
    return [event["props"][STEP_KEYS[name]] for event in captured(page)
            if event["name"] == name and event["props"]["tool"] == tool]


def steps(page, *, tool, starts=(), outcomes=(), blocks=()):
    events = [event for event in captured(page) if event["name"] in STEP_KEYS]
    assert all(event["props"]["tool"] == tool for event in events), events
    for name, expected in zip(STEP_KEYS, (starts, outcomes, blocks)):
        actual = [event["props"][STEP_KEYS[name]] for event in events if event["name"] == name]
        assert actual == list(expected), (tool, name, actual, expected)


def choose_lesson(page, path):
    page.locator('[data-source=textbook]').tap()
    picker = page.locator('.zh-picker' if path == WORKSHEET else '#exam-picker')
    picker.locator('[data-field=publisher]').select_option('康軒')
    picker.locator('[data-field=grade]').select_option('1')
    picker.locator('[data-list] input[value="1"]').check()
    return picker


def apply_lesson(page, base, path):
    tool, field = ('zh_worksheet', '#zh-input') if path == WORKSHEET else ('zh_exam', '#words')
    page.goto(base + path)
    picker = choose_lesson(page, path)
    editor = page.locator(field)
    editor.fill('山')
    page.once('dialog', lambda dialog: dialog.dismiss())
    picker.locator('[data-apply]').tap()
    expect(editor).to_have_value('山')
    steps(page, tool=tool, starts=('textbook',), outcomes=('cancelled',))

    if path == EXAM:
        held = []
        # The initial context-exam preload may already be in flight.
        page.route('**/zh-worksheet/db_core.js', lambda route: held.append(route))
        page.reload(wait_until='domcontentloaded')
        # Choosing a source before the draft returns skips the restore, so wait for it first.
        expect(editor).to_have_value('山')
        picker = choose_lesson(page, path)
        expect(editor).to_have_value('山')
        page.once('dialog', lambda dialog: dialog.accept())
        picker.locator('[data-apply]').tap()
        expect(picker.locator('[data-apply]')).to_be_disabled()
        assert not seen(page, 'lesson_apply', tool)
        expect(page.locator("script[src$='/db_core.js']")).to_have_count(1)
        assert len(held) == 1
        editor.fill('水')
        held.pop().continue_()
        expect(picker.locator('[data-apply]')).to_be_enabled()
        expect(editor).to_have_value('水')
        steps(page, tool=tool, starts=('textbook',), outcomes=('failed',))
    page.once('dialog', lambda dialog: dialog.accept())
    picker.locator('[data-apply]').tap()
    expect(editor).not_to_have_value('山' if path == WORKSHEET else '水')
    expected = ('cancelled', 'applied') if path == WORKSHEET else ('failed', 'applied')
    steps(page, tool=tool, starts=('textbook',), outcomes=expected)


def press_disabled(page, button):
    expect(button).to_be_disabled()
    button.scroll_into_view_if_needed()
    box = button.bounding_box()
    assert box
    page.touchscreen.tap(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)


def worksheet(page, base):
    page.goto(base + WORKSHEET + '?probe=' + MARKER)
    editor, generate = page.locator('#zh-input'), page.locator('#zh-generate')
    page.wait_for_function("() => document.querySelector('.zh-engine')?.contentWindow?.worksheetStrokeCatalogReady?.()")
    expect(page.locator('#zh-count')).to_contain_text('0 /')
    steps(page, tool='zh_worksheet')
    press_disabled(page, generate)
    editor.fill(MARKER)
    press_disabled(page, generate)
    editor.fill('倒')
    page.locator('.zh-readings summary').tap()
    reading = page.locator('.zh-reading-row input').first
    reading.fill('x')
    press_disabled(page, generate)
    reading.fill('ㄉㄠˇ')

    page.evaluate("""() => {
      const engine = document.querySelector('.zh-engine').contentWindow;
      window.prepareOriginal = engine.prepareWorksheetStrokes;
      engine.prepareWorksheetStrokes = () => Promise.reject(Error('synthetic unavailable'));
    }""")
    generate.tap()
    expect(page.locator('.zh-action-status')).to_contain_text('載入未完成')
    page.evaluate("""() => {
      const engine = document.querySelector('.zh-engine').contentWindow;
      engine.prepareWorksheetStrokes = window.prepareOriginal;
      window.renderOriginal = engine.renderSheets;
      engine.renderSheets = () => { throw Error('synthetic render error'); };
    }""")
    generate.tap()
    expect(page.locator('.zh-action-status')).to_contain_text('無法產生練習紙')
    page.evaluate("() => { document.querySelector('.zh-engine').contentWindow.renderSheets = window.renderOriginal; }")
    generate.tap()
    expect(page.locator('.zh-page-frame')).to_be_visible()
    assert [event['name'] for event in captured(page)].count('tool_generate') == 1
    steps(page, tool='zh_worksheet', starts=('typed',),
          blocks=('empty', 'invalid_input', 'needs_reading', 'load_failed', 'other'))
    page.reload()
    expect(editor).to_have_value('倒')
    steps(page, tool='zh_worksheet')


def exam(page, base):
    page.goto(base + EXAM)
    page.locator('[data-source=custom]').tap()
    generate = page.locator('#generate')
    generate.tap()
    editor = page.locator('#words')
    editor.fill(MARKER)
    generate.tap()
    editor.fill('山')
    generate.tap()
    editor.fill('同 ㄊㄨㄥˊ\n童 ㄊㄨㄥˊ')
    generate.tap()
    expect(page.locator('#status')).to_contain_text('答案不同')
    editor.fill('山 ㄕㄢ')
    generate.tap()
    expect(page.locator('#pages .sheet')).to_be_visible()
    steps(page, tool='zh_exam', starts=('typed',),
          blocks=('empty', 'invalid_input', 'needs_reading', 'invalid_input'))
    page.reload()
    expect(editor).to_have_value('山 ㄕㄢ')
    steps(page, tool='zh_exam')


def context_exam(page, base):
    page.goto(base + EXAM)
    page.locator('[data-exam-mode=context]').tap()
    generate = page.locator('#ctx-generate')
    generate.tap()
    page.locator('#ctx-title').fill(MARKER)
    generate.tap()
    page.locator('#ctx-article').fill('慢慢行')
    generate.tap()
    targets = page.locator('#ctx-targets-input')
    targets.fill('雲')
    generate.tap()
    targets.fill('行 雲')
    generate.tap()
    page.locator('#ctx-confirm-partial').tap()
    expect(page.locator('#ctx-status')).to_contain_text('請確認讀音')
    page.locator('#ctx-occurrences input[data-index]').first.fill('ㄒㄧㄥˊ')
    generate.tap()
    page.locator('#ctx-confirm-partial').tap()
    expect(page.locator('#ctx-status')).to_contain_text('已產生')
    assert [event['name'] for event in captured(page)].count('tool_generate') == 1
    steps(page, tool='zh_exam', starts=('typed',),
          blocks=('empty', 'empty', 'empty', 'invalid_input', 'invalid_input', 'needs_reading', 'invalid_input'))


def exam_identity(page, base):
    page.goto(base + EXAM)
    page.locator('[data-exam-mode=context]').tap()
    page.evaluate("""() => {
      window.EduFamilyLearning = {loadFailed:true, active:() => true};
    }""")
    page.locator('#ctx-generate').tap()
    steps(page, tool='zh_exam', blocks=('load_failed',))
    page.evaluate("""() => {
      delete window.EduFamilyLearning;
      delete window.EduFamilySync;
      dispatchEvent(new Event('edu-family-sync-changed'));
    }""")
    page.locator('[data-exam-mode=words]').tap()
    page.locator('#words').fill('山 ㄕㄢ')
    # Simulate a bridge that temporarily cannot establish a valid output scope.
    page.evaluate("() => { window.EduFamilyLearning = {active: () => false}; }")
    page.locator('#generate').evaluate("button => button.click()")
    steps(page, tool='zh_exam', starts=('typed',), blocks=('load_failed', 'other'))
    page.evaluate("""() => {
      delete window.EduFamilyLearning;
      dispatchEvent(new Event('edu-family-sync-changed'));
    }""")
    page.locator('#words').fill('山 ㄕㄢ')
    page.locator('#generate').tap()
    expect(page.locator('#pages .sheet')).to_be_visible()
    steps(page, tool='zh_exam', starts=('typed',), blocks=('load_failed', 'other'))


def handoff(page, base):
    link = ('#practice=1&tool=worksheet&pub=kang-xuan&year=115&grade=1&term=1'
            '&edition=v.synthetic-ret-02-a&lessons=1&kind=writing&grid=tian&paper=a4&zhuyin=1&strokes=0')
    page.goto(base + WORKSHEET + '?probe=' + MARKER + link)
    card = page.locator('[data-lesson-handoff]')
    accept = card.get_by_role('button', name='使用這份')
    expect(accept).to_be_visible()
    steps(page, tool='zh_worksheet')
    accept.tap()
    expect(page.locator('#zh-input')).to_have_value('竹')
    steps(page, tool='zh_worksheet', starts=('link',), outcomes=('applied',))
    returning = page.context.new_page()
    returning.goto(base + WORKSHEET)
    resume = returning.locator('[data-last-resume]')
    expect(resume).to_be_visible()
    steps(returning, tool='zh_worksheet')
    resume.tap()
    steps(returning, tool='zh_worksheet', starts=('resume',))
    returning.locator('[data-apply]').tap()
    expect(returning.locator('#zh-input')).to_have_value('竹')
    steps(returning, tool='zh_worksheet', starts=('resume',), outcomes=('applied',))
    returning.locator('.zh-to-exam').tap()
    returning.wait_for_url(base + EXAM)
    expect(returning.locator('#words')).to_have_value('竹 ㄓㄨˊ')
    steps(returning, tool='zh_exam', outcomes=('applied',))


def english(page, base):
    for path, tool in (
        ('english-dictation', 'en_dictation'), ('english-spelling', 'en_spelling'),
        ('english-flashcards', 'en_cards'),
    ):
        page.goto(f'{base}/tools/{path}/')
        editor, generate = page.locator('#dictation-input'), page.locator('#dictation-generate')
        steps(page, tool=tool)
        generate.tap()
        editor.fill(MARKER + '||')
        generate.tap()
        editor.fill(MARKER)
        generate.tap()
        expect(page.locator('#dictation-print')).to_be_enabled()
        steps(page, tool=tool, starts=('typed',), blocks=('empty', 'invalid_input'))

    page.goto(base + '/tools/english-story-exam/')
    steps(page, tool='en_story_exam')
    page.locator('#story-grade').press('ArrowDown')
    page.locator('#story-topic').press('End')
    expect(page.locator('#story-print')).to_be_disabled()
    page.locator('#story-grade').press('Home')
    expect(page.locator('#story-preview .student-sheet')).to_be_visible()
    steps(page, tool='en_story_exam', starts=('example',), blocks=('empty',))


def schema(page, base):
    page.goto(base + EXAM)
    results = page.evaluate("""marker => [
      wtgTrack('tool_start', {tool:'zh_exam', via:marker}),
      wtgTrack('lesson_apply', {tool:'zh_exam', outcome:marker}),
      wtgTrack('generate_blocked', {tool:'zh_exam', reason:marker}),
      wtgTrack('tool_start', {tool:'en_cards', via:'typed'}),
      wtgTrack('tool_start', {tool:'zh_exam'}),
      wtgTrack('lesson_apply', {tool:'zh_exam'}),
      wtgTrack('generate_blocked', {tool:'zh_exam'}),
      wtgTrack('lesson_apply', {tool:'zh_exam', outcome:'failed', words:marker, child:marker}),
      wtgTrack('generate_blocked', {tool:'zh_exam', reason:'empty', url:marker}),
    ]""", MARKER)
    assert results == [False] * 7 + [True, True], results
    steps(page, tool='zh_exam', outcomes=('failed',), blocks=('empty',))
    page.evaluate("""() => {
      const editor = document.querySelector('#words');
      editor.value = '山 ㄕㄢ';
      editor.dispatchEvent(new InputEvent('input', {bubbles:true}));
    }""")
    steps(page, tool='zh_exam', outcomes=('failed',), blocks=('empty',))


def protected_routes(page, base):
    for path in ('/account/', '/workbench/', '/tools/chinese-curriculum/'):
        page.goto(base + path + '?probe=' + MARKER)
        assert page.evaluate('typeof wtgTrack') == 'undefined', path
        page.add_script_tag(url='/measure.js')
        assert page.evaluate("""() => {
          const props = {tool:'zh_exam', via:'typed', outcome:'failed', reason:'empty'};
          return !wtgTrack.enabled && typeof wtgToolStep === 'undefined' &&
            ['tool_start', 'lesson_apply', 'generate_blocked'].every(name => wtgTrack(name, props) === false);
        }"""), path
        assert not captured(page), path


def opt_out(page, base, flag, value):
    page.add_init_script(f"Object.defineProperty(navigator, '{flag}', {{value: {json.dumps(value)}}})")
    page.goto(base + '/tools/english-dictation/')
    page.locator('#dictation-input').fill(MARKER + '||')
    page.locator('#dictation-generate').tap()
    assert not captured(page) and not page.evaluate('wtgTrack.enabled'), flag


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('build', type=Path)
    parser.add_argument('channel')
    args = parser.parse_args()
    start = monotonic()
    failures = []
    cases = [worksheet, exam, context_exam, exam_identity, english, schema, protected_routes, handoff]
    cases += [
        ('worksheet_apply', lambda page, base: apply_lesson(page, base, WORKSHEET)),
        ('exam_apply', lambda page, base: apply_lesson(page, base, EXAM)),
        ('dnt', lambda page, base: opt_out(page, base, 'doNotTrack', '1')),
        ('gpc', lambda page, base: opt_out(page, base, 'globalPrivacyControl', True)),
    ]
    source = catalog_source(args.build, CATALOG)
    with loopback(args.build) as base, sync_playwright() as pw:
        browser = pw.chromium.launch(channel=args.channel)
        for case in cases:
            name, run = case if isinstance(case, tuple) else (case.__name__, case)
            with browser.new_context(viewport={'width': 390, 'height': 844}, has_touch=True,
                                     is_mobile=True, service_workers='block', reduced_motion='reduce') as context:
                context.set_default_timeout(3500)
                context.add_init_script(INIT)
                context.route('**/*', lambda route: route.continue_()
                              if route.request.url.startswith(base + '/') else route.abort())
                use_catalog(context, source)
                page = context.new_page()
                errors = []
                page.on('pageerror', lambda error: errors.append(str(error)))
                try:
                    run(page, base)
                    assert not errors, errors
                    print(f'PASS {name}', flush=True)
                except (AssertionError, Error) as error:
                    failures.append(name)
                    print(f'FAIL {name}: {error}', flush=True)
        browser.close()
    print(f'funnel_steps: {len(cases) - len(failures)}/{len(cases)} passed in {monotonic() - start:.1f}s')
    return int(bool(failures))


if __name__ == '__main__':
    raise SystemExit(main())
