"""Browser regression for the textbook-to-worksheet flow, using synthetic lessons only."""
import argparse
from functools import partial
from http.server import ThreadingHTTPServer
import json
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
    picker.locator('[data-field="edition"]').select_option(index=1)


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
        if not picker.locator('details').evaluate('el => el.open'):
            picker.locator('summary').click()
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
        picker.locator('[data-workbook-remove]').click()
        expect(picker.locator('[data-workbook-status]')).to_contain_text('已移除')
        expect(older.locator('.zh-picker [data-list] input')).to_have_count(0)
        assert page.evaluate("localStorage.getItem('edu-r11p-workbook-1151-v1')") is None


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
                    run(browser, base)
                    workbook_flow(browser, base)
                finally:
                    browser.close()
        finally:
            server.shutdown()
            thread.join()
    args.receipt.parent.mkdir(parents=True, exist_ok=True)
    args.receipt.write_text(json.dumps({'status':'passed', 'fixture':'synthetic', 'channel':args.channel, 'checks':['legacy and home entry', 'imported verified lessons', 'multiple selections', 'PDF', 'replacement cancellation and invalidation', 'exam handoff', 'parent entry', 'phone viewport', 'outbound requests blocked']}, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print('Lesson flow passed.')


if __name__ == '__main__':
    main()
