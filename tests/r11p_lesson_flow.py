"""Browser regression for the textbook-to-worksheet flow, using synthetic lessons only."""
import argparse
from functools import partial
from http.server import ThreadingHTTPServer
import json
import hashlib
import zipfile
from xml.sax.saxutils import escape
import re
from io import BytesIO

from pypdf import PdfReader
from pathlib import Path
import threading

from playwright.sync_api import expect, sync_playwright
from r11p_curriculum import QuietHandler, import_files, materials


def choose(picker, publisher, grade="2"):
    for field, value in (("publisher", publisher), ("year", "115"), ("grade", grade), ("semester", "1")):
        picker.locator(f'[data-field="{field}"]').select_option(value)
    if picker.locator('[data-field="edition"]').is_visible():
        picker.locator('[data-field="edition"]').select_option(index=1)


def empty_first_screen(browser, base):
    with browser.new_context(viewport={"width": 375, "height": 667}, locale="zh-TW") as context:
        page = context.new_page()
        for route, selector in (("/tools/chinese-worksheet/?source=textbook", ".zh-picker"), ("/tools/chinese-exam/", "#exam-picker")):
            page.goto(base + route)
            picker = page.locator(selector)
            expect(picker.locator('[data-empty-actions]')).to_be_visible()
            expect(picker.locator('[data-catalog-status]')).to_have_text('')
            expect(picker.locator('[data-status]')).to_have_text('')
            expect(picker.locator('[data-filters]')).to_be_hidden()
            expect(picker.locator('[data-empty-custom]')).to_be_visible()
            expect(picker.get_by_role('link', name='前往教材管理')).to_have_attribute('href', '/workbench/#curriculum-management')
            expect(picker.locator('.lp-advanced')).to_have_count(0)
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


def empty_read_failures(browser, base):
    with browser.new_context(locale='zh-TW') as context:
        page = context.new_page()
        for route, selector in (('/tools/chinese-worksheet/?source=textbook', '.zh-picker'), ('/tools/chinese-exam/', '#exam-picker')):
            page.goto(base + route)
            for key in ('edu-r11p-curricula-v1', 'edu-r11p-parent-lessons-v1'):
                page.evaluate("key => {localStorage.clear(); localStorage.setItem(key, '{corrupt');}", key)
                page.reload()
                picker = page.locator(selector)
                expect(picker.locator('[data-empty-actions]')).to_be_visible()
                expect(picker.locator('[data-empty-message]')).to_contain_text('可先使用')
                expect(picker.locator('[data-empty-message]')).not_to_contain_text('目前沒有')
                error = picker.locator('[data-catalog-status]' if key.endswith('curricula-v1') else '[data-status]')
                expect(error).to_contain_text('無法讀取')
                expect(picker.locator('[data-empty-custom]')).to_be_visible()
                assert page.evaluate('key => localStorage.getItem(key)', key) == '{corrupt'
                if key.endswith('curricula-v1'):
                    page.evaluate('key => localStorage.removeItem(key)', key)
                    picker.locator('[data-catalog-retry]').click()
                    expect(picker.locator('[data-empty-message]')).to_contain_text('目前沒有')


def photo_transfer(browser, base):
    with browser.new_context(locale="zh-TW") as context:
        page = context.new_page()
        page.goto(base + '/tools/chinese-exam/')
        seed = """(age) => sessionStorage.setItem('edu-zh-worksheet-photo-transfer', JSON.stringify({photoEntries:[{word:'學校',pronunciation:['ㄒㄩㄝˊ','ㄒㄧㄠˋ'],blanks:[2]}],scope:EduWeek.readScope().value,identityKey:'guest',bindingKey:'guest',createdAt:Date.now()-age}))"""
        page.evaluate(seed, 600001)
        page.goto(base + '/tools/chinese-worksheet/')
        expect(page.locator('#zh-input')).to_have_value('')
        assert page.evaluate("sessionStorage.getItem('edu-zh-worksheet-photo-transfer')") is None
        page.goto(base + '/tools/chinese-exam/')
        page.evaluate(seed, 0)
        page.evaluate("() => { const x = JSON.parse(sessionStorage.getItem('edu-zh-worksheet-photo-transfer')); x.scope = 'different-child'; sessionStorage.setItem('edu-zh-worksheet-photo-transfer', JSON.stringify(x)); }")
        page.goto(base + '/tools/chinese-worksheet/')
        expect(page.locator('#zh-input')).to_have_value('')
        assert page.evaluate("sessionStorage.getItem('edu-zh-worksheet-photo-transfer')") is None
        # A payload without the sender's guard identity is refused (R12B Wave 5, F4).
        page.goto(base + '/tools/chinese-exam/')
        page.evaluate(seed, 0)
        page.evaluate("() => { const x = JSON.parse(sessionStorage.getItem('edu-zh-worksheet-photo-transfer')); delete x.identityKey; sessionStorage.setItem('edu-zh-worksheet-photo-transfer', JSON.stringify(x)); }")
        page.goto(base + '/tools/chinese-worksheet/')
        expect(page.locator('#zh-input')).to_have_value('')
        assert page.evaluate("sessionStorage.getItem('edu-zh-worksheet-photo-transfer')") is None
        page.goto(base + '/tools/chinese-exam/')
        page.evaluate(seed, 0)
        page.goto(base + '/tools/chinese-worksheet/')
        expect(page.locator('#zh-input')).to_have_value('學校')
        expect(page.get_by_label('第 2 字 校 的注音')).to_have_value('ㄒㄧㄠˋ')
        expect(page.locator('.zh-source-status')).to_contain_text('僅限本機')
        expect(page.locator('#zh-generate')).to_be_enabled(timeout=20000)
        page.locator('#zh-generate').click()
        expect(page.locator('#zh-download')).to_be_enabled(timeout=30000)
        page.locator('.zh-to-exam').click()
        expect(page.locator('#words')).to_have_value('學校 ㄒㄩㄝˊ ㄒㄧㄠˋ')
        expect(page.locator('#photo-to-worksheet')).to_be_visible()
        page.locator('#generate').click()
        expect(page.locator('#pages .character').nth(0)).to_have_text('學')
        expect(page.locator('#pages .character').nth(1)).not_to_have_text('校')
        page.locator('#photo-to-worksheet').click()
        expect(page.locator('#zh-input')).to_have_value('學校')
        page.locator('.zh-readings summary').click()
        page.get_by_label('第 2 字 校 的注音').fill('ㄒㄧㄠˋ')
        page.locator('.zh-to-exam').click()
        expect(page.locator('#words')).to_have_value('學 ㄒㄩㄝˊ\n校 ㄒㄧㄠˋ')
        expect(page.locator('#photo-to-worksheet')).to_be_hidden()
        expect(page.locator('#exam-picker [data-list] input:checked')).to_have_count(0)


def run(browser, base):
    blocked, errors = [], []
    with browser.new_context(service_workers='block', viewport={"width": 390, "height": 844}, locale="zh-TW", accept_downloads=True) as context:
        def route(request):
            if request.request.url.startswith(base + "/"):
                request.continue_()
            else:
                blocked.append(request.request.url)
                request.abort()
        context.route("**/*", route)
        page = context.new_page()
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(base + "/tools/chinese-curriculum/")
        for publisher, digest, char in (("康軒", "a", "木"), ("南一", "b", "行")):
            files = materials(publisher, digest, char)
            candidate = json.loads(files[0]['buffer'])
            candidate['editions'][0]['lessons'][1]['characters'].append({'character': char, 'kind': 'writing'})
            files[0]['buffer'] = json.dumps(candidate).encode('utf-8')
            import_files(page, files)
            expect(page.locator("#import-status")).to_have_text("已匯入 1 個教材版本。")
            expect(page.locator("#curriculum-publisher option").filter(has_text=publisher)).to_have_count(1)
        # Follow the real legacy fallback entry, then operate the actual worksheet.
        page.goto(base + "/zh-worksheet/index.html?local=1")
        page.get_by_role("link", name="依課本選課").click()
        expect(page).to_have_url(base + "/tools/chinese-worksheet/?source=textbook")
        expect(page.locator("#zh-input")).to_be_visible()
        picker = page.locator(".zh-picker")
        choose(picker, "康軒")
        expect(picker.locator('[data-list] input')).to_have_count(2)
        expect(picker.locator('[data-list]')).not_to_contain_text("第 3 課")
        picker.locator('[data-list] input').nth(0).check()
        picker.locator('[data-list] input').nth(1).check()
        expect(picker.locator('[data-writing]')).to_have_text("木")
        expect(picker.locator('[data-recognition]')).to_have_text("雨")
        picker.locator('[data-kind]').select_option("both")
        picker.locator('[data-apply]').click()
        expect(page.locator('#zh-input')).to_have_value("木雨")
        expect(page.locator('#zh-generate')).to_be_enabled(timeout=20000)
        page.locator('#zh-generate').click()
        expect(page.locator('#zh-download')).to_be_enabled(timeout=30000)
        with page.expect_download(timeout=60000) as download:
            page.locator('#zh-download').click()
        pdf = download.value.path().read_bytes()
        assert pdf.startswith(b'%PDF-') and len(pdf) > 1000
        pdf_page = PdfReader(BytesIO(pdf)).pages[0]
        assert abs(float(pdf_page.mediabox.width) - 595.28) < 2
        assert abs(float(pdf_page.mediabox.height) - 841.89) < 2
        # Rejecting replacement preserves the input and generated artifact.
        page.get_by_role('button', name='修改選課').click()
        choose(picker, "南一")
        picker.locator('[data-list] input').first.check()
        page.once('dialog', lambda dialog: dialog.dismiss())
        picker.locator('[data-apply]').click()
        expect(page.locator('#zh-input')).to_have_value("木雨")
        expect(page.locator('#zh-download')).to_be_enabled()
        page.once('dialog', lambda dialog: dialog.accept())
        picker.locator('[data-apply]').click()
        expect(page.locator('#zh-input')).to_have_value("行")
        expect(page.locator('#zh-download')).to_be_disabled()
        assert page.evaluate("sessionStorage.getItem('edu-zh-exam-transfer')") is None
        page.locator('.zh-readings summary').click()
        page.get_by_label('第 1 字 行 的注音').fill('ㄒㄧㄥˊ')
        page.locator('.zh-to-exam').click()
        expect(page).to_have_url(base + '/tools/chinese-exam/')
        expect(page.locator('#words')).to_have_value('行 ㄒㄧㄥˊ')
        exam_picker = page.locator('#exam-picker')
        expect(exam_picker).to_be_visible()
        for field, value in (('publisher', '南一'), ('year', '115'), ('grade', '2'), ('semester', '1')):
            expect(exam_picker.locator(f'[data-field={field}]')).to_have_value(value)
        expect(exam_picker.locator('[data-list] input[value="1"]')).to_be_checked()
        draft = page.evaluate("JSON.parse(sessionStorage.getItem('edu-lesson-draft-v1-exam'))")
        assert draft and draft['scope'] is None and draft['data']['content']['words'] == '行 ㄒㄧㄥˊ'
        page.locator('#generate').click()
        expect(page.locator('#child')).to_be_enabled()
        expect(page.locator('#pages .reading')).to_have_text('ㄒㄧㄥˊ')
        expect(page.locator('#pages .character')).not_to_have_text('行')
        page.locator('#answers').click()
        expect(page.locator('#pages .character')).to_have_text('行')
        page.locator('[data-exam-mode=context]').click()
        expect(page.locator('#ctx-title')).to_have_value('公園裡的白雲噴泉')
        expect(page.locator('#ctx-targets-input')).to_have_value('行')
        expect(exam_picker).to_be_hidden()
        page.reload()
        expect(page.locator('#words')).to_have_value('行 ㄒㄧㄥˊ')
        assert page.evaluate("sessionStorage.getItem('edu-zh-exam-transfer')") is None
        page.locator('.exam-sources [data-source=review]').click()
        expect(page.locator('#status')).to_contain_text('沒有勾選')
        expect(page.locator('#words')).to_have_value('')
        page.locator('.exam-sources [data-source=textbook]').click()
        expect(page.locator('#words')).to_have_value('行 ㄒㄧㄥˊ')
        # New parent-provided lesson works with no JSON import in a fresh context below.
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
        assert not blocked and not errors, (blocked, errors)
    with browser.new_context(service_workers='block', viewport={"width": 390, "height": 844}, locale="zh-TW") as context:
        context.route('**/*', route)
        page = context.new_page()
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(base + '/workbench/?materials=1#curriculum-management')
        picker = page.locator('#curriculum-manager')
        expect(picker.locator('[data-manual]')).to_be_visible()
        picker.locator('[data-manual] > summary').click()
        picker.locator('[data-own="year"]').fill('115')
        picker.locator('[data-own="lesson"]').fill('1')
        picker.locator('[data-own="writing"]').fill('山山水')
        picker.locator('[data-own="recognition"]').fill('日')
        picker.locator('[data-save]').click()
        expect(picker.locator('[data-result]')).to_contain_text('已儲存')
        choose(picker, '康軒', grade='1')
        picker.locator('[data-list] input').check()
        picker.locator('[data-kind]').select_option('recognition')
        picker.get_by_role('button', name='製作國字練習紙').click()
        expect(page).to_have_url(base + '/tools/chinese-worksheet/')
        expect(page.locator('#zh-input')).to_have_value('日')
        assert page.evaluate("sessionStorage.getItem('edu-lesson-tool-transfer-v1')") is None
        page.reload()
        expect(page.locator('#zh-input')).to_have_value('日')
        expect(page.locator('.lesson-summary')).to_contain_text('自備教材')
        page.goto(base + '/workbench/?materials=1#curriculum-management')
        picker = page.locator('#curriculum-manager')
        choose(picker, '康軒', grade='1')
        expect(picker.locator('[data-list] input')).to_have_count(1)
        picker.locator('[data-manual] > summary').click()
        picker.locator('[data-own="lesson"]').fill('2')
        picker.locator('[data-own="writing"]').fill('天')
        picker.locator('[data-save]').click()
        expect(picker.locator('[data-list] input')).to_have_count(2)
        page.once('dialog', lambda dialog: dialog.accept())
        picker.locator('[data-delete]').click()
        expect(picker.locator('[data-result]')).to_contain_text('已刪除')
        expect(picker.locator('[data-list] input')).to_have_count(1)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
        assert not blocked and not errors, (blocked, errors)


def workbook_flow(browser, base):
    # Stub only the parser: no private workbook or source characters enter the test.
    course = {"publisher": "康軒", "academicYear": 115, "grade": 2, "semester": 1,
              "sourceVersion": "f" * 64, "versionLabel": "synthetic.xlsx",
              "expectedLessons": [1], "lessons": [{"number": 1, "title": "合成課次",
              "status": "verified", "source": "https://example.invalid/synthetic",
              "characters": [{"character": "木", "kind": "writing"}]}]}
    with browser.new_context(service_workers='block', locale="zh-TW") as context:
        def stub(route):
            route.fulfill(content_type="text/javascript", body=(
                "export async function readLessonWorkbook(file) { "
                "if (file.name === 'bad.xlsx') throw new Error('bad'); "
                "return " + json.dumps([course], ensure_ascii=False) + "; }"))
        context.route("**/lesson-workbook.js", stub)
        page = context.new_page()
        page.goto(base + '/workbench/?materials=1#curriculum-management')
        picker = page.locator('#curriculum-manager')
        picker.locator('[data-workbook-consent]').check()
        picker.locator('[data-workbook-file]').set_input_files({"name": "bad.xlsx", "mimeType": "application/octet-stream", "buffer": b"bad"})
        expect(picker.locator('[data-workbook-status]')).to_contain_text('無法核對')
        assert page.evaluate("localStorage.getItem('edu-r11p-workbook-1151-v1')") is None
        picker.locator('[data-workbook-file]').set_input_files({"name": "fixture.xlsx", "mimeType": "application/octet-stream", "buffer": b"fixture"})
        expect(picker.locator('[data-workbook-status]')).to_contain_text('已核對')
        expect(picker.locator('[data-list] input')).to_have_count(1)
        picker.locator('[data-list] input').check()
        picker.get_by_role('button', name='製作國字練習紙').click()
        expect(page.locator('#zh-input')).to_have_value('木')
        page.goto(base + '/tools/chinese-exam/')
        page.locator('[data-source="textbook"]').click()
        picker = page.locator('#exam-picker')
        expect(picker.locator('[data-list] input')).to_have_count(1)
        picker.locator('[data-list] input').check()
        picker.locator('[data-apply]').click()
        expect(page.locator('#words')).to_have_value(re.compile('木'))
        older = context.new_page()
        older.goto(base + '/tools/chinese-worksheet/?source=textbook')
        expect(older.locator('.zh-picker [data-list] input')).to_have_count(1)
        page.goto(base + '/workbench/?materials=1#curriculum-management')
        picker = page.locator('#curriculum-manager')
        page.once('dialog', lambda dialog: dialog.accept())
        picker.locator('[data-workbook-remove]').click()
        expect(picker.locator('[data-workbook-status]')).to_contain_text('已移除')
        expect(older.locator('.zh-picker [data-list] input')).to_have_count(0)
        assert page.evaluate("localStorage.getItem('edu-r11p-workbook-1151-v1')") is None





def source_buttons(browser, base, evidence):
    for width in (375, 390):
        with browser.new_context(service_workers='block', viewport={"width":width,"height":667}, locale='zh-TW') as context:
            context.route('**/photo-source.js', lambda route: route.fulfill(content_type='text/javascript', body="export const photoAvailable=true; export async function mountPhotoSource(host) { host.textContent='測試照片來源'; return {destroy(){}}; }"))
            page = context.new_page()
            for route, group, picker in (('/tools/chinese-worksheet/', '.zh-sources', '.zh-picker'), ('/tools/chinese-exam/', '.exam-sources', '#exam-picker')):
                page.goto(base + route)
                buttons = page.locator(group + ' button')
                expect(buttons).to_have_count(4)
                assert buttons.all_text_contents() == ['▤課本教材', '✎自訂生字', '↻錯題複習', '拍照辨識']
                for button in buttons.all():
                    assert button.bounding_box()['height'] >= 44
                    expect(button.locator('[aria-hidden="true"]')).to_have_count(1)
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                page.screenshot(path=str(evidence / (('worksheet' if 'worksheet' in route else 'exam') + f'-{width}.png')))
                if 'worksheet' in route:
                    page.locator(group + ' [data-source="textbook"]').click()
                page.locator(picker + ' [data-empty-photo]').click()
                expect(page.get_by_text('測試照片來源')).to_be_visible()
                page.locator(group + ' [data-source="textbook"]').click()
                page.locator(picker + ' [data-empty-custom]').click()
                expect(page.locator('#zh-input' if 'worksheet' in route else '#words')).to_be_focused()
            page.goto(base + '/tools/chinese-curriculum/')
            import_files(page, materials('康軒', 'a', '木'))
            expect(page.locator('#import-status')).to_contain_text('已匯入')
            for route, picker in (('/tools/chinese-worksheet/?source=textbook', '.zh-picker'), ('/tools/chinese-exam/', '#exam-picker')):
                page.goto(base + route)
                expect(page.locator(picker + ' [data-field="publisher"]')).to_be_visible()
                for field in ('publisher', 'year', 'grade', 'semester'):
                    field_locator = page.locator(picker + f' [data-field="{field}"]')
                    box = field_locator.bounding_box()
                    assert box['height'] >= 44 and box['y'] + box['height'] <= 667, (route, width, field, box)


def single_picker_mount(browser, base):
    for route, selector in (('/tools/chinese-worksheet/?source=textbook', '.zh-picker'), ('/tools/chinese-exam/', '#exam-picker')):
        with browser.new_context(service_workers='block', viewport={'width':375, 'height':667}, locale='zh-TW') as context:
            page = context.new_page()
            page.goto(base + '/tools/chinese-curriculum/')
            import_files(page, materials('康軒', 'a', '木'))
            expect(page.locator('#import-status')).to_contain_text('已匯入')
            def hold(route):
                response = route.fetch()
                source, count = re.subn(r'(export function mountLessonPicker\([^\n]+?\) \{)',
                    r'\1 window.__pickerMounts = (window.__pickerMounts || 0) + 1;', response.text(), count=1)
                assert count == 1
                route.fulfill(response=response, body='await new Promise(resolve => window.__releasePicker = resolve);\n' + source)
            context.route('**/lesson-picker.js', hold)
            page.goto(base + route)
            page.wait_for_function('() => typeof window.__releasePicker === "function"')
            page.locator('[data-source="textbook"]').click()
            page.evaluate('window.__releasePicker()')
            picker = page.locator(selector)
            expect(picker.locator('[data-list] input')).to_have_count(2)
            assert page.evaluate('window.__pickerMounts') == 1
            page.evaluate("window.dispatchEvent(new Event('edu-family-sync-changed'))")
            picker.locator('[data-list] input').first.check()
            picker.locator('[data-list] input').nth(1).check()
            expect(picker.locator('[data-writing]')).to_have_text('木')
            picker.locator('[data-apply]').click()
            expect(page.locator('#zh-input' if 'worksheet' in route else '#words')).to_have_value(re.compile('木'))


def repeated_fresh_entry(browser, base):
    with browser.new_context(locale='zh-TW') as seed:
        page = seed.new_page()
        page.goto(base + '/tools/chinese-curriculum/')
        import_files(page, materials('康軒', 'a', '木'))
        expect(page.locator('#import-status')).to_contain_text('已匯入')
        catalog = page.evaluate("localStorage.getItem('edu-r11p-curricula-v1')")
    for route, selector in (('/tools/chinese-worksheet/', '.zh-picker'), ('/tools/chinese-exam/', '#exam-picker')):
        for _ in range(8):
            with browser.new_context(viewport={'width':375, 'height':667}, locale='zh-TW') as context:
                page = context.new_page()
                page.goto(base + '/')
                page.evaluate("value => localStorage.setItem('edu-r11p-curricula-v1', value)", catalog)
                page.locator(f'.home-tasks a[href^="{route}"]').click()
                page.locator('[data-source="textbook"]').click()
                picker = page.locator(selector)
                expect(picker.locator('[data-list] input')).to_have_count(2)
                picker.locator('[data-list] input').first.check()
                picker.locator('[data-list] input').nth(1).check()
                expect(picker.locator('[data-writing]')).to_have_text('木')
                picker.locator('[data-apply]').click()
                expect(page.locator('#zh-input' if 'worksheet' in route else '#words')).to_have_value(re.compile('木'))

def management_json_and_scope(browser, base):
    with browser.new_context(viewport={"width": 375, "height": 667}, locale="zh-TW") as context:
        page = context.new_page()
        page.goto(base + '/workbench/?materials=1#curriculum-management')
        manager = page.locator('#curriculum-manager')
        manager.locator('[data-json] > summary').click()
        files = materials('康軒', 'a', '木')
        manager.locator('[data-json-files]').set_input_files(files)
        manager.locator('[data-json-import]').click()
        expect(manager.locator('[data-json-status]')).to_contain_text('已匯入 1 個')
        choose(manager, '康軒')
        expect(manager.locator('[data-list] input')).to_have_count(2)
        page.goto(base + '/tools/chinese-exam/')
        expect(page.locator('#exam-picker .lp-advanced')).to_have_count(0)
        choose(page.locator('#exam-picker'), '康軒')
        expect(page.locator('#exam-picker [data-list] input')).to_have_count(2)
        page.goto(base + '/workbench/?materials=1#curriculum-management')
        page.evaluate("localStorage.setItem('edu-r11p-curricula-v1', '{corrupt')")
        page.reload()
        manager = page.locator('#curriculum-manager')
        manager.locator('[data-json] > summary').click()
        manager.locator('[data-json-files]').set_input_files(files)
        manager.locator('[data-json-import]').click()
        expect(manager.locator('[data-json-status]')).to_contain_text('無法讀取 JSON')
        assert page.evaluate("localStorage.getItem('edu-r11p-curricula-v1')") == '{corrupt'

    # Synthetic bridge exercises the existing verified-child contract without an account.
    with browser.new_context(service_workers='block', viewport={"width": 390, "height": 844}, locale="zh-TW") as context:
        # Only this synthetic bridge test substitutes the family bootstrap.
        context.route('**/account/family-bootstrap.js', lambda route: route.fulfill(content_type='text/javascript', body=''))
        context.add_init_script("""(() => {
          const selection = () => { try { return JSON.parse(sessionStorage.getItem('edu-family-scope-v1')); } catch { return null; } };
          window.EduFamilyLearning = {selection, active:() => !!selection(), ready:Promise.resolve(),
            store:{curriculumPreference:() => { if (!selection() || sessionStorage.getItem('test-verified') !== 'yes') throw Error('unverified'); return null; }, saveCurriculumPreference:async()=>{}}};
          window.EduFamilySync = {getState:() => ({authenticated: sessionStorage.getItem('test-verified') === 'yes', enabled:!!selection(), activeChild:selection()?.child})};
        })()""")
        page = context.new_page()
        page.goto(base + '/workbench/?materials=1#curriculum-management')
        page.evaluate("""() => { sessionStorage.setItem('test-verified','yes'); sessionStorage.setItem('edu-family-scope-v1',JSON.stringify({owner:'owner',session:'session',family:'family',child:'child-a',expires:Date.now()/1000+3600})); }""")
        page.reload()
        manager = page.locator('#curriculum-manager')
        manager.locator('[data-manual] > summary').click()
        manager.locator('[data-own="lesson"]').fill('1')
        manager.locator('[data-own="writing"]').fill('山水')
        manager.locator('[data-save]').click()
        expect(manager.locator('[data-result]')).to_contain_text('離開此頁')
        assert page.evaluate("localStorage.getItem('edu-r11p-parent-lessons-v1')") is None
        manager.get_by_role('button', name='製作國字練習紙').click()
        expect(page).to_have_url(base + '/tools/chinese-worksheet/')
        expect(page.locator('#zh-input')).to_have_value('山水')
        assert page.evaluate("sessionStorage.getItem('edu-lesson-tool-transfer-v1')") is None
        page.reload()
        expect(page.locator('#zh-input')).to_have_value('山水')
        expect(page.locator('.lesson-summary')).to_be_empty()
        # The child's temporary lesson is not persisted after navigation.
        page.goto(base + '/workbench/?materials=1#curriculum-management')
        expect(page.locator('#curriculum-manager [data-list] input')).to_have_count(0)
        manager = page.locator('#curriculum-manager')
        manager.locator('[data-manual] > summary').click()
        manager.locator('[data-own="lesson"]').fill('1')
        manager.locator('[data-own="writing"]').fill('山')
        manager.locator('[data-save]').click()
        manager.get_by_role('button', name='製作國語考卷').click()
        expect(page).to_have_url(base + '/tools/chinese-exam/')
        expect(page.locator('#words')).to_have_value(re.compile('山'))
        assert page.evaluate("sessionStorage.getItem('edu-lesson-tool-transfer-v1')") is None
        page.goto(base + '/workbench/?materials=1#curriculum-management')
        scope = '["owner","session","family","child-a"]'
        def seed(target, timestamp='Date.now()'):
            page.evaluate("""({target, scope, timestamp}) => sessionStorage.setItem('edu-lesson-tool-transfer-v1', JSON.stringify({version:1,text:'山',kind:'writing',target,scope,createdAt:timestamp}))""", {'target':target, 'scope':scope, 'timestamp': 0 if timestamp == 'expired' else int(__import__('time').time()*1000)})
        # Switched child, logout, wrong route and expired payload are consumed without use.
        for case in ('child', 'logout', 'route', 'expired'):
            page.evaluate("""() => {sessionStorage.setItem('test-verified','yes'); sessionStorage.setItem('edu-family-scope-v1',JSON.stringify({owner:'owner',session:'session',family:'family',child:'child-a',expires:Date.now()/1000+3600})); }""")
            seed('exam' if case == 'route' else 'worksheet', 'expired' if case == 'expired' else 'now')
            if case == 'child':
                page.evaluate("""() => {const x=JSON.parse(sessionStorage.getItem('edu-family-scope-v1')); x.child='child-b'; sessionStorage.setItem('edu-family-scope-v1',JSON.stringify(x));}""")
            if case == 'logout':
                page.evaluate("sessionStorage.removeItem('edu-family-scope-v1'); sessionStorage.removeItem('test-verified')")
            page.goto(base + '/tools/chinese-worksheet/')
            # The empty editor appears before the transfer is judged; its message marks the decision.
            expect(page.locator('.zh-source-status')).to_contain_text('請回到教材管理重新選課')
            expect(page.locator('#zh-input')).to_have_value('')
            assert page.evaluate("sessionStorage.getItem('edu-lesson-tool-transfer-v1')") is None
            page.goto(base + '/workbench/?materials=1#curriculum-management')

def synthetic_workbook():
    """A bounded XLSX fixture made only from invented character rows."""
    shared = ['冊', '年度', '年級', '學期', '課次', '類型', '生字',
              '115 test', '習寫字', '認讀字', '木', '雨', '114 test',
              '木頭(6),木箱(5)', '雨天(5)', '小木屋(4)', '生字常見程度', '音旁',
              '同音旁課內字(常見程度)', '同音旁課外字(常見程度)', '字首雙字詞in_EDU(常見程度)',
              '字首雙字詞not_EDU(常見程度)', '字尾雙字詞in_EDU(常見程度)', '字尾雙字詞not_EDU(常見程度)',
              '三字或以上詞彙in_EDU(常見程度)', '三字或以上詞彙not_EDU(常見程度)']
    namespace = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
    strings = (f'<sst xmlns="{namespace}">' + ''.join(
        '<si><t>' + escape(value) + '</t></si>' for value in shared) + '</sst>')
    archive = BytesIO()
    with zipfile.ZipFile(archive, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('xl/sharedStrings.xml', strings)
        for sheet in range(3):
            rows = []
            def add(values):
                number = len(rows) + 1
                cells = []
                for column, value in enumerate(values):
                    if value is None:
                        continue
                    kind, content = value
                    cells.append(f'<c r="{chr(65 + column)}{number}"' +
                                 (' t="s"' if kind == 's' else '') +
                                 f'><v>{content}</v></c>')
                rows.append(f'<row r="{number}">' + ''.join(cells) + '</row>')
            add([('s', i) for i in [*range(7), *range(16, 26)]])
            for grade in range(1, 7):
                lessons = list(range(1, 12))
                if sheet == 0 and grade in (1, 2):
                    lessons.append(12)
                if sheet in (0, 1) and grade == 1:
                    lessons.append(None)
                for lesson in lessons:
                    for kind, char in ((8, 10), (9, 11)):
                        add([('s', 7), ('n', 115), ('n', grade), ('n', 1),
                             None if lesson is None else ('n', lesson), ('s', kind), ('s', char)])
                for lesson in range(1, 10 if grade == 6 else 13):
                    add([('s', 12), ('n', 114), ('n', grade), ('n', 2), ('n', lesson),
                         ('s', 8), ('s', 10), None, None, None, None, ('s', 13),
                         ('s', 14), None, None, ('s', 15), None])
            z.writestr(f'xl/worksheets/sheet{sheet + 1}.xml',
                       f'<worksheet xmlns="{namespace}"><sheetData>' + ''.join(rows) + '</sheetData></worksheet>')
    return archive.getvalue()


def real_parser_flow(browser, base, directory):
    fixture = synthetic_workbook()
    fixture_hash = hashlib.sha256(fixture).hexdigest()
    original = (directory / 'lesson-workbook.js').read_text(encoding='utf-8')
    hash_match = re.search(r"const HASH = '([0-9a-f]{64})';", original)
    assert hash_match and hash_match.group(1) != fixture_hash
    patched = original.replace(hash_match.group(1), fixture_hash, 1)
    assert patched != original
    with browser.new_context(service_workers='block') as context:
        def local_only(route):
            if route.request.url.startswith(base + '/'):
                route.continue_()
            else:
                route.abort()
        context.route('**/*', local_only)
        page = context.new_page()
        page.goto(base + '/')
        # The untouched deployed module must reject this synthetic file.
        rejected = page.evaluate("""async bytes => {
          try { await (await import('/lesson-workbook.js')).readLessonWorkbook(new File([new Uint8Array(bytes)], 'synthetic.xlsx')); return false; }
          catch { return true; }
        }""", list(fixture))
        assert rejected
        # Isolated page and module route: only the hash literal is substituted.
        page.close()
        context.route('**/synthetic-parser.js', lambda route: route.fulfill(content_type='text/javascript', body=patched))
        page = context.new_page()
        page.goto(base + '/')
        courses = page.evaluate("""async bytes => (await import('/synthetic-parser.js')).readLessonWorkbook(new File([new Uint8Array(bytes)], 'synthetic.xlsx'))""", list(fixture))
        assert len(courses) == 36
        assert sum(len(c['lessons']) for c in courses if c['academicYear'] == 115) == 194
        assert sum(len(c['lessons']) for c in courses if c['academicYear'] == 114) == 195
        excluded = {(1, 3, 2), (1, 6, 2), (2, 2, 2), (2, 5, 11), (2, 6, 3), (2, 6, 11)}
        names = ['南一', '康軒', '翰林']
        for course in courses:
            sheet = names.index(course['publisher'])
            grade = course['grade']
            if course['academicYear'] == 114:
                assert course['semester'] == 2
                assert course['expectedLessons'] == list(range(1, 10 if grade == 6 else 13))
                for lesson in course['lessons']:
                    assert lesson['characters'] == [{'character': '木', 'kind': 'writing'}]
                    assert lesson['extensions'] == ['木頭', '小木屋']
                continue
            expected = set(range(1, 12)) | ({12} if sheet == 0 and grade in (1, 2) else set())
            assert set(course['expectedLessons']) == expected
            assert {l['number'] for l in course['lessons']} == {n for n in expected if (sheet, grade, n) not in excluded}
            for lesson in course['lessons']:
                assert lesson['characters'] == [{'character': '木', 'kind': 'writing'}, {'character': '雨', 'kind': 'recognition'}]
        damaged = bytearray(fixture)
        damaged[len(damaged) // 2] ^= 1
        assert page.evaluate("""async bytes => {
          try { await (await import('/synthetic-parser.js')).readLessonWorkbook(new File([new Uint8Array(bytes)], 'synthetic.xlsx')); return false; }
          catch { return true; }
        }""", list(damaged))


def quick_start_flow(browser, base, directory):
    fixture = synthetic_workbook()
    script = (directory / "lesson-workbook.js").read_text(encoding="utf-8")
    digest = hashlib.sha256(fixture).hexdigest()
    script = re.sub(r"const HASH = '[0-9a-f]{64}';", f"const HASH = '{digest}';", script, count=1)
    with browser.new_context(service_workers='block', viewport={"width":375, "height":667}) as context:
        external = []
        def internal_only(route):
            if route.request.url.startswith(base + "/"):
                route.continue_()
            else:
                external.append(route.request.url)
                route.abort()
        context.route("**/*", internal_only)
        context.route("**/lesson-workbook.js", lambda r: r.fulfill(content_type="text/javascript", body=script))
        page = context.new_page()
        page.goto(base + "/tools/chinese-exam/")
        picker = page.locator("#exam-picker")
        guide = picker.locator("[data-quick-start]")
        expect(guide.locator("summary")).to_be_in_viewport()
        guide.locator("summary").click()
        expect(guide.locator("[data-source-download]")).to_have_attribute(
            "href", re.compile(r"^https://ball\.ling\.sinica\.edu\.tw/brain/download/radical/[^/]+20260723\.xlsx$"))
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        file = guide.locator("[data-workbook-file]")
        expect(file).to_be_disabled()
        guide.locator("[data-workbook-consent]").check()
        def select_file(data):
            file.set_input_files({"name":"test.xlsx","mimeType":"application/octet-stream","buffer":data})
        select_file(b"wrong version")
        expect(guide.locator("[data-workbook-status]")).to_contain_text("檔案無法核對")
        assert page.evaluate("localStorage.getItem('edu-r11p-workbook-1151-v1')") is None
        select_file(fixture)
        expect(guide).to_be_hidden()
        expect(picker.locator("[data-empty-actions]")).to_be_hidden()
        expect(picker.locator("[data-status]")).to_contain_text("請選擇出版社")
        for publisher in ("康軒", "翰林", "南一"):
            choose(picker, publisher)
            expect(picker.locator('[data-list] input[value="6"]')).to_be_visible()
        picker.locator('[data-list] input[value="6"]').check()
        page.evaluate("window.MOE_DATA = {木:{zhuyin:['ㄇㄨˋ<br>陸⃝ㄇㄨˊ']}}")
        picker.locator("[data-apply]").click()
        expect(page.locator("#words")).to_have_value("木 ㄇㄨˋ")
        page.locator("#words").fill("木 ㄇㄨˋ\n目 ㄇㄨˋ")
        page.locator("#generate").click()
        expect(page.locator("#child")).to_be_disabled()
        page.get_by_role("button",name="改用混合題型出卷").click()
        expect(page.locator("#type")).to_have_value("mixed")
        expect(page.locator("#child")).to_be_enabled()
        page.goto(base + "/tools/chinese-worksheet/?source=textbook")
        picker = page.locator(".zh-picker")
        expect(picker.locator("[data-filters]")).to_be_visible()
        expect(picker.locator("[data-quick-start]")).to_be_hidden()
        choose(picker,"翰林")
        expect(picker.locator('[data-list] input[value="2"]')).to_have_count(0)
        picker.locator('[data-list] input[value="6"]').check()
        picker.locator("[data-apply]").click()
        expect(page.locator("#zh-input")).to_have_value("木")
        page.reload()
        expect(page.locator("#zh-input")).to_have_value("木")
        expect(page.locator("#zh-count")).to_have_text("1 / 4,000 字")
        page.goto(base + "/resources/")
        page.goto(base + "/tools/chinese-worksheet/")
        expect(page.locator("#zh-input")).to_have_value("木")
        expect(page.locator(".lesson-summary")).to_contain_text("翰林")
        page.get_by_role('button', name='修改選課').click()
        expect(picker.locator('[data-unavailable]')).to_contain_text('尚未收錄')
        assert picker.locator('[data-field=semester] option[value="2"]').evaluate('(e) => e.disabled')
        picker.locator('[data-field=year]').select_option('114')
        expect(page.locator('#zh-input')).to_have_value('')
        expect(picker.locator('[data-selection-context]')).to_be_hidden()
        picker.locator('[data-field=grade]').select_option('2')
        expect(picker.locator('[data-field=semester]')).to_have_value('2')
        expect(picker.locator('[data-list] input[value="2"]')).to_have_count(0)
        picker.locator('[data-list] input[value="3"]').check()
        expect(picker.locator('[data-selection-context]')).to_contain_text('第 3 課｜課名待確認')
        picker.locator('[data-extensions] summary').click()
        expect(picker.locator('[data-extension-list] input:checked')).to_have_count(0)
        picker.locator('[data-extension-list] input').first.check()
        picker.locator('[data-apply]').click()
        expect(page.locator('#zh-input')).to_have_value('木頭')
        page.locator('#zh-input').fill('水')
        page.get_by_role('button', name='修改選課').click()
        picker.locator('[data-field=year]').select_option('115')
        expect(page.locator('#zh-input')).to_have_value('水')
        expect(picker.locator('[data-extensions]')).to_be_hidden()
        page.goto(base + '/tools/chinese-exam/')
        picker = page.locator('#exam-picker')
        for key, value in [('publisher','康軒'), ('year','114'), ('grade','2')]:
            picker.locator(f'[data-field={key}]').select_option(value)
        picker.locator('[data-list] input[value="1"]').check()
        picker.locator('[data-extensions] summary').click()
        picker.locator('[data-extension-list] input').first.check()
        picker.locator('[data-apply]').click()
        expect(page.locator('#words')).to_have_value(re.compile(r'^木頭 \S+ \S+$'))
        page.locator('#type').select_option('zhuyin')
        page.locator('#generate').click()
        expect(page.locator('#pages .question')).to_have_count(1)
        assert not external


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--directory', type=Path, required=True)
    parser.add_argument('--channel', choices=('chrome', 'chromium'), default='chrome')
    parser.add_argument('--receipt', type=Path, required=True)
    args = parser.parse_args()
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=args.directory.resolve())) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(channel=None if args.channel == 'chromium' else args.channel)
                try:
                    base = f'http://127.0.0.1:{server.server_port}'
                    empty_first_screen(browser, base)
                    empty_read_failures(browser, base)
                    source_buttons(browser, base, args.receipt.parent)
                    photo_transfer(browser, base)
                    run(browser, base)
                    workbook_flow(browser, base)
                    management_json_and_scope(browser, base)
                    single_picker_mount(browser, base)
                    repeated_fresh_entry(browser, base)
                    real_parser_flow(browser, base, args.directory)
                    quick_start_flow(browser, base, args.directory)
                finally:
                    browser.close()
        finally:
            server.shutdown()
            thread.join()
    args.receipt.parent.mkdir(parents=True, exist_ok=True)
    args.receipt.write_text(json.dumps({'status':'passed', 'fixture':'synthetic', 'channel':args.channel, 'checks':['legacy and home entry', 'imported verified lessons', 'multiple selections', 'PDF', 'replacement cancellation and invalidation', 'exam handoff', 'parent entry', 'phone viewport', 'outbound requests blocked', 'real parser synthetic workbook and hash rejection','direct textbook setup and same-device reuse','alternate readings and homophone recovery', 'manager JSON and corrupt preservation', 'child scoped one-time transfer and rejection', 'catalog and own-data read errors with retry', 'single mount during concurrent source selection', 'eight fresh entries per Chinese tool']}, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print('Lesson flow passed.')


if __name__ == '__main__':
    main()
