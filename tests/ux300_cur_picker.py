"""Wave 1 browser checks. Run via node --test tests/ux300_cur_wave1.mjs after building."""
import argparse
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from r11ux_curriculum_private_helper import loopback


def fixture_catalog(directory):
    catalog = {"version": "test-115", "attribution": "合成教材", "editions": [
        {"publisher": "康軒", "grade": 2, "lessons": [
            {"number": 1, "writing": "木", "recognition": "水", "title": "樹木", "reference": "1234567890123"},
            {"number": 9, "writing": "象", "recognition": "林", "title": "大象", "reference": "1234567890124"}]},
        {"publisher": "南一", "year": 114, "semester": 2, "practice": True, "grade": 1, "lessons": [
            {"number": 3, "title": "花園", "reference": "1234567890125", "recognition": "",
             "words": ["花園", "園丁", "丁字", "字形", "形象"], "writing": "花園丁字形象"}]}]}
    src = (directory / "lesson-catalog.js").read_text(encoding="utf8")
    assert src.count("const INCLUDED = null;") == 1
    src = src.replace("const INCLUDED = null;", "const INCLUDED = " + json.dumps(catalog) + ";")
    return src


def restrict_to_loopback(context, base):
    external = []

    def local(route):
        if route.request.url.startswith(base + '/'):
            route.continue_()
        else:
            external.append(route.request.url)
            route.abort()

    context.route('**/*', local)
    return external


def check(browser, base, directory):
    src = fixture_catalog(directory)
    with browser.new_context(service_workers='block', viewport={"width": 375, "height": 667}) as ctx:
        external = restrict_to_loopback(ctx, base)
        ctx.route('**/lesson-catalog.js', lambda r: r.fulfill(content_type='text/javascript',
            body="await window.catalogBarrier;\n" + src))
        ctx.route('**/picker-test', lambda r: r.fulfill(content_type='text/html',
            body='<meta charset="utf-8"><script src="/week.js"></script><main></main>'))
        ctx.add_init_script("""window.captured = JSON.parse(sessionStorage.getItem('edu-lesson-tool-transfer-v1'))""")
        page = ctx.new_page()
        page.goto(base + '/workbench/#curriculum-management')
        manager = page.locator('#curriculum-manager')
        expect(manager.get_by_role('button', name='製作國字練習紙')).to_be_disabled()
        expect(manager.locator('[data-manual],[data-json],[data-workbook-consent],[data-delete],[data-target]')).to_have_count(0)
        expect(page.get_by_role('link', name='管理自備教材', exact=True)).to_be_visible()
        manager.locator('[data-field=publisher]').select_option('南一')
        manager.locator('[data-list] input[value="3"]').check()
        manager.get_by_label('園丁', exact=True).check()
        manager.get_by_label('花園', exact=True).check()
        manager.get_by_role('button', name='製作國語考卷').click()
        expect(page).to_have_url(base + '/tools/chinese-exam/')
        practice = page.evaluate('window.captured.selection')
        assert practice['sourceType'] == 'original-practice' and practice['catalogId'] == 'garden-114-2-v1'
        assert practice['extensions'] == ['園丁', '花園'] and practice['text'] == '園丁\n花園'
        assert practice['lessons'] == [{'number': 3, 'title': '花園'}]

        page.goto(base + '/workbench/#curriculum-management')
        manager.locator('[data-field=publisher]').select_option('康軒')
        manager.locator('[data-list] input[value="1"]').check()
        manager.locator('[data-list] input[value="9"]').check()
        manager.locator('[data-kind]').select_option('both')
        manager.get_by_role('button', name='製作國字練習紙').click()
        expect(page).to_have_url(base + '/tools/chinese-worksheet/')
        expect(page.locator('#zh-input')).to_have_value('木水象林')
        textbook = page.evaluate('window.captured.selection')
        assert textbook['sourceType'] == 'textbook' and textbook['academicYear'] == 115

        for target, path, editor, status in [
                ('worksheet', '/tools/chinese-worksheet/', '#zh-input', '.zh-source-status'),
                ('exam', '/tools/chinese-exam/', '#words', '#status')]:
            page.evaluate("""target => sessionStorage.setItem('edu-lesson-tool-transfer-v1', JSON.stringify({
                version:1, target, scope:null, createdAt:Date.now(), kind:'writing', text:'木'}))""", target)
            page.goto(base + path)
            expect(page.locator(status)).to_contain_text('舊版教材只帶入文字')
            assert '木' in page.locator(editor).input_value()

        def mount(selection, child=False, own=False):
            page.goto(base + '/picker-test')
            page.evaluate("""async ({selection, child, own}) => {
              if (child) {
                const identity = {owner:'o', session:'s', family:'f', child:'a', expires:Date.now()/1000+600};
                sessionStorage.setItem('edu-family-scope-v1',JSON.stringify(identity));
                window.EduFamilyLearning = {active:()=>true, selection:()=>identity, store:{
                  curriculumPreference:()=>({publisher:'nan-yi',year:114,semester:2,grade:1,lesson:3})}};
                window.EduFamilySync = {getState:()=>({authenticated:true,enabled:true,activeChild:'a'})};
              } else sessionStorage.removeItem('edu-family-scope-v1');
              if (own) localStorage.setItem('edu-r11p-parent-lessons-v1',JSON.stringify([{
                publisher:'翰林',academicYear:110,grade:4,semester:2,number:7,writing:'魚',recognition:''}]));
              window.catalogBarrier = new Promise(resolve => window.releaseCatalog = resolve);
              const {mountLessonPicker} = await import('/lesson-picker.js');
              window.api = mountLessonPicker(document.querySelector('main'),{initialSelection:selection});
            }""", {"selection": selection, "child": child, "own": own})

        mount(textbook, child=True)
        assert page.evaluate('releaseCatalog(); api.ready') == {'ok': True, 'restored': True}
        page.evaluate("window.dispatchEvent(new Event('edu-family-sync-changed'))")
        assert page.evaluate('api.getSelection()') == textbook
        assert page.locator('[data-field]').evaluate_all('els=>els.map(el=>el.value)') == [
            '康軒', '115', '2', '1', textbook['editionId']]
        assert page.locator('[data-list] input:checked').count() == 2
        expect(page.locator('[data-selection-context]')).to_contain_text('第 9 課｜大象')
        assert page.evaluate("s=>api.restoreSelection(s,{scope:null})", textbook)['reason'] == 'scope_mismatch'
        assert page.evaluate('s=>api.restoreSelection(s)', practice)['restored']
        assert page.evaluate('api.getSelection()') == practice
        expect(page.locator('[data-origin]')).to_contain_text('字樹依課名自編')
        expect(page.get_by_label('園丁', exact=True)).to_be_checked()
        expect(page.get_by_label('花園', exact=True)).to_be_checked()
        expect(page.locator('[data-kind]')).to_have_value('extension')
        for changes, reason, missing in [
                ({'publisher':'不存在'}, 'catalog_missing', [1, 9]),
                ({'editionId':'old'}, 'edition_mismatch', []),
                ({'lessons':[{'number':99, 'title':'缺課'}]}, 'missing_lessons', [99]),
                ({'text':'舊'}, 'content_mismatch', [])]:
            result = page.evaluate('s=>api.restoreSelection(s)', {**textbook, **changes})
            assert result == {'ok':False, 'restored':False, 'reason':reason, 'missingLessons':missing}
            expect(page.locator('[data-result]')).to_contain_text('請重新')
            assert page.evaluate('api.getSelection()') == practice

        page.evaluate("sessionStorage.removeItem('edu-family-scope-v1')")
        assert page.evaluate('api.getSelection()') is None
        assert page.evaluate('s=>api.restoreSelection(s)', practice)['reason'] == 'scope_mismatch'

        mount(textbook, own=True)
        page.locator('[data-list] input[value="7"]').check()
        result = page.evaluate('releaseCatalog(); api.ready')
        assert result['reason'] == 'superseded' and not result['restored']
        expect(page.locator('[data-field=publisher]')).to_have_value('翰林')
        expect(page.locator('[data-list] input[value="7"]')).to_be_checked()
        assert page.evaluate('api.getSelection().sourceType') == 'user-imported'
        mount(textbook)
        page.evaluate('s=>{window.latest=api.restoreSelection(s); releaseCatalog()}', practice)
        assert page.evaluate('api.ready')['reason'] == 'superseded'
        assert page.evaluate('latest')['restored'] and page.evaluate('api.getSelection()') == practice
        assert not external, external


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    parser.add_argument('channel', nargs='?', default='chrome')
    args = parser.parse_args()
    build = args.directory.resolve()
    with loopback(build) as origin, sync_playwright() as pw:
        chrome = pw.chromium.launch(channel=args.channel)
        try:
            check(chrome, origin, build)
        finally:
            chrome.close()
