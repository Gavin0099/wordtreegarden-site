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
        for route, selector in (("/tools/chinese-worksheet/", ".zh-picker"), ("/tools/chinese-exam/", "#exam-picker")):
            page.goto(base + route)
            picker = page.locator(selector)
            expect(picker.locator('[data-field="publisher"]')).to_be_visible()
            assert page.evaluate("scrollY === 0 && document.activeElement === document.body && document.documentElement.scrollWidth <= innerWidth")
            for name in ("publisher", "year", "grade", "semester"):
                field = picker.locator(f'[data-field="{name}"]')
                box = field.bounding_box()
                assert box['y'] + box['height'] <= 667, (route, name, box)
            publisher = picker.locator('[data-field="publisher"]')
            assert publisher.locator('option').all_text_contents()[1:] == ['康軒', '南一', '翰林']
            publisher.focus()
            page.keyboard.press('Tab')
            assert picker.locator('[data-field="year"]').evaluate('el => document.activeElement === el')
            for name, value in (("publisher", "康軒"), ("year", "115"), ("grade", "2"), ("semester", "1")):
                picker.locator(f'[data-field="{name}"]').select_option(value)
            expect(picker.locator('[data-list] input')).to_have_count(0)
            expect(picker.locator('[data-status]')).to_contain_text('尚無')
            assert not picker.locator('.lp-advanced').evaluate('el => el.open')


def photo_transfer(browser, base):
    with browser.new_context(locale="zh-TW") as context:
        page = context.new_page()
        page.goto(base + '/tools/chinese-exam/')
        seed = """(age) => sessionStorage.setItem('edu-zh-worksheet-photo-transfer', JSON.stringify({photoEntries:[{word:'學校',pronunciation:['ㄒㄩㄝˊ','ㄒㄧㄠˋ'],blanks:[2]}],scope:EduWeek.readScope().value,createdAt:Date.now()-age}))"""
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
        page.get_by_label('第 2 字 校 的注音').fill('ㄒㄧㄠˋ')
        page.locator('.zh-to-exam').click()
        expect(page.locator('#words')).to_have_value('學 ㄒㄩㄝˊ\n校 ㄒㄧㄠˋ')
        expect(page.locator('#photo-to-worksheet')).to_be_hidden()


def run(browser, base):
    blocked, errors = [], []
    with browser.new_context(viewport={"width": 390, "height": 844}, locale="zh-TW", accept_downloads=True) as context:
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
        for publisher, digest, char in (("康軒", "a", "木"), ("南一", "b", "林")):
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
        choose(picker, "南一")
        picker.locator('[data-list] input').first.check()
        page.once('dialog', lambda dialog: dialog.dismiss())
        picker.locator('[data-apply]').click()
        expect(page.locator('#zh-input')).to_have_value("木雨")
        expect(page.locator('#zh-download')).to_be_enabled()
        page.once('dialog', lambda dialog: dialog.accept())
        picker.locator('[data-apply]').click()
        expect(page.locator('#zh-input')).to_have_value("林")
        expect(page.locator('#zh-download')).to_be_disabled()
        assert page.evaluate("sessionStorage.getItem('edu-zh-exam-transfer')") is None
        page.get_by_label('第 1 字 林 的注音').fill('ㄌㄧㄣˊ')
        page.locator('.zh-to-exam').click()
        expect(page).to_have_url(base + '/tools/chinese-exam/')
        expect(page.locator('#words')).to_have_value('林 ㄌㄧㄣˊ')
        page.locator('#generate').click()
        expect(page.locator('#child')).to_be_enabled()
        expect(page.locator('#pages .reading')).to_have_text('ㄌㄧㄣˊ')
        expect(page.locator('#pages .character')).not_to_have_text('林')
        page.locator('#answers').click()
        expect(page.locator('#pages .character')).to_have_text('林')
        page.reload()
        expect(page.locator('#words')).to_have_value('')
        page.locator('.exam-sources [data-source=review]').click()
        expect(page.locator('#status')).to_contain_text('沒有勾選')
        expect(page.locator('#words')).to_have_value('')
        # New parent-provided lesson works with no JSON import in a fresh context below.
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
        assert not blocked and not errors, (blocked, errors)
    with browser.new_context(viewport={"width": 390, "height": 844}, locale="zh-TW") as context:
        context.route('**/*', route)
        page = context.new_page()
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(base + '/')
        page.get_by_role('link', name='寫國字 國字練習紙 →').click()
        expect(page.locator('#zh-input')).to_be_visible()
        page.locator('[data-source="textbook"]').click()
        picker = page.locator('.zh-picker')
        picker.locator('.lp-advanced > summary').click()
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
        picker.locator('[data-apply]').click()
        expect(page.locator('#zh-input')).to_have_value('日')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
        assert not blocked and not errors, (blocked, errors)


def workbook_flow(browser, base):
    # Stub only the parser: no private workbook or source characters enter the test.
    course = {"publisher": "康軒", "academicYear": 115, "grade": 2, "semester": 1,
              "sourceVersion": "f" * 64, "versionLabel": "synthetic.xlsx",
              "expectedLessons": [1], "lessons": [{"number": 1, "title": "合成課次",
              "status": "verified", "source": "https://example.invalid/synthetic",
              "characters": [{"character": "木", "kind": "writing"}]}]}
    with browser.new_context(locale="zh-TW") as context:
        def stub(route):
            route.fulfill(content_type="text/javascript", body=(
                "export async function readLessonWorkbook(file) { "
                "if (file.name === 'bad.xlsx') throw new Error('bad'); "
                "return " + json.dumps([course], ensure_ascii=False) + "; }"))
        context.route("**/lesson-workbook.js", stub)
        page = context.new_page()
        page.goto(base + '/tools/chinese-worksheet/?source=textbook')
        picker = page.locator('.zh-picker')
        picker.locator('.lp-advanced > summary').click()
        picker.locator('[data-workbook-consent]').check()
        picker.locator('[data-workbook-file]').set_input_files({"name": "bad.xlsx", "mimeType": "application/octet-stream", "buffer": b"bad"})
        expect(picker.locator('[data-workbook-status]')).to_contain_text('無法核對')
        assert page.evaluate("localStorage.getItem('edu-r11p-workbook-1151-v1')") is None
        picker.locator('[data-workbook-file]').set_input_files({"name": "fixture.xlsx", "mimeType": "application/octet-stream", "buffer": b"fixture"})
        expect(picker.locator('[data-workbook-status]')).to_contain_text('已核對')
        expect(picker.locator('[data-list] input')).to_have_count(1)
        picker.locator('[data-list] input').check()
        picker.locator('[data-apply]').click()
        expect(page.locator('#zh-input')).to_have_value('木')
        page.reload()
        expect(picker.locator('[data-list] input')).to_have_count(1)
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
        page.once('dialog', lambda dialog: dialog.accept())
        picker.locator('.lp-advanced > summary').click()
        picker.locator('[data-workbook-remove]').click()
        expect(picker.locator('[data-workbook-status]')).to_contain_text('已移除')
        expect(older.locator('.zh-picker [data-list] input')).to_have_count(0)
        assert page.evaluate("localStorage.getItem('edu-r11p-workbook-1151-v1')") is None



def synthetic_workbook():
    """A bounded XLSX fixture made only from invented character rows."""
    shared = ['冊', '年度', '年級', '學期', '課次', '類型', '生字',
              '115 test', '習寫字', '認讀字', '木', '雨']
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
            add([('s', i) for i in range(7)])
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
    with browser.new_context() as context:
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
        assert len(courses) == 18 and sum(len(c['lessons']) for c in courses) == 194
        excluded = {(1, 3, 2), (1, 6, 2), (2, 2, 2), (2, 5, 11), (2, 6, 3), (2, 6, 11)}
        names = ['南一', '康軒', '翰林']
        for course in courses:
            sheet = names.index(course['publisher'])
            grade = course['grade']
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
                    photo_transfer(browser, base)
                    run(browser, base)
                    workbook_flow(browser, base)
                    real_parser_flow(browser, base, args.directory)
                finally:
                    browser.close()
        finally:
            server.shutdown()
            thread.join()
    args.receipt.parent.mkdir(parents=True, exist_ok=True)
    args.receipt.write_text(json.dumps({'status':'passed', 'fixture':'synthetic', 'channel':args.channel, 'checks':['legacy and home entry', 'imported verified lessons', 'multiple selections', 'PDF', 'replacement cancellation and invalidation', 'exam handoff', 'parent entry', 'phone viewport', 'outbound requests blocked', 'real parser synthetic workbook and hash rejection']}, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print('Lesson flow passed.')


if __name__ == '__main__':
    main()
