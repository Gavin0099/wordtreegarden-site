"""Check real catalog selections and their printable output on a loopback build."""
import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import unicodedata

from playwright.sync_api import expect, sync_playwright
from pypdf import PdfReader

from r11ux_curriculum_private_helper import loopback
from ux300_cur01_repro import use_baseline_catalog


OUT = Path(__file__).resolve().parents[1] / 'artifacts/ux300-cur/cur10-outputs'
MANAGER = '/workbench/#curriculum-management'
FIELDS = {'publisher': 'publisher', 'year': 'academicYear', 'grade': 'grade', 'semester': 'semester'}
PICKERS = {'worksheet': '.zh-picker', 'exam': '#exam-picker'}
# UTF-8, LF-separated character/reading pairs from the reviewed CUR-01 example.
LESSON_9_READINGS = '24714b11b078d672f2cdd60395616d5a35441617e45c12d02bcbb8ac7cdd0c8d'


def plan(course):
    lessons = sorted(course['lessons'], key=lambda lesson: lesson['number'])
    count = 1 if course['grade'] % 2 else 2
    if course['original']:
        kind = 'writing' if course['grade'] == 1 else 'extension'
    elif (course['publisher'], course['grade']) == ('康軒', 2):
        lesson, = [item for item in lessons if item['number'] == 9]
        assert unicodedata.normalize('NFKC', lesson['title']) == '大象有多重?'
        return 'writing', [lesson]
    else:
        kind = 'recognition' if any(c['kind'] == 'recognition' for lesson in lessons
                                    for c in lesson['characters']) else 'writing'
    if kind == 'extension':
        eligible = [lesson for lesson in lessons if lesson.get('gardenWords')]
    else:
        eligible = [lesson for lesson in lessons if any(c['kind'] == kind for c in lesson['characters'])]
    assert eligible, (course['publisher'], course['grade'], kind)
    return kind, eligible[:count]


def worksheet_pdf(page, text):
    page.locator('#zh-generate').click()
    download = page.locator('#zh-download')
    expect(download).to_be_enabled(timeout=30000)
    engine = page.frame_locator('.zh-engine')
    sheets = engine.locator('#sheets-container .sheet-page')
    count = sheets.count()
    preview_chars = []
    for i in range(count):
        expect(page.locator('.zh-page-number')).to_have_text(f'第 {i + 1} / {count} 頁')
        shown = page.frame_locator('.zh-page-frame').locator('.sheet-page')
        # Compare the current visible page (including stroke SVGs) with the export DOM.
        assert shown.evaluate('e => e.isEqualNode(parent.document.querySelector(".zh-engine")'
                              f'.contentDocument.querySelectorAll("#sheets-container .sheet-page")[{i}])')
        preview_chars.extend(shown.locator('.char-text').evaluate_all(
            "els => els.map(el => el.querySelector('img')?.alt ?? el.textContent)"))
        if i + 1 < count:
            page.locator('.zh-next').click()
    assert ''.join(preview_chars) == text
    # Observe the real export's page captures and JPEGs without changing their bytes.
    engine.locator('body').evaluate("""() => {
        const originalCapture = window.captureWorksheetPage, createURL = URL.createObjectURL;
        window.capturedPages = []; window.jpegHashes = [];
        window.captureWorksheetPage = function(sheet, ...args) {
            capturedPages.push([...document.querySelectorAll('#sheets-container .sheet-page')].indexOf(sheet));
            return originalCapture(sheet, ...args);
        };
        URL.createObjectURL = function(blob) {
            if (blob.type === 'image/jpeg') jpegHashes.push(blob.arrayBuffer()
              .then(bytes => crypto.subtle.digest('SHA-256', bytes))
              .then(hash => [...new Uint8Array(hash)].map(n => n.toString(16).padStart(2, '0')).join('')));
            return createURL.call(URL, blob);
        };
    }""")
    with page.expect_download(timeout=90000) as event:
        download.click()
    path = OUT / 'worksheet-kangxuan-g2-l9.pdf'
    event.value.save_as(path)
    expect(page.locator('.zh-status')).to_contain_text('PDF 已產生')
    assert path.read_bytes().startswith(b'%PDF-') and path.stat().st_size > 1000
    pdf = PdfReader(path)
    assert len(pdf.pages) == count > 0
    assert engine.locator('body').evaluate('() => capturedPages') == list(range(count))
    hashes = engine.locator('body').evaluate('() => Promise.all(jpegHashes)')
    assert len(hashes) == count
    for i, sheet in enumerate(pdf.pages):
        w, h = map(float, (sheet.mediabox.width, sheet.mediabox.height))
        assert abs(w - 595.28) < 2 and abs(h - 841.89) < 2, (w, h)
        # jsPDF shares the resource dictionary; inspect the image actually painted here.
        name, = [args[0] for args, op in sheet.get_contents().operations if op == b'Do']
        image = sheet.images[name]
        assert image.image.width > 1000 and image.image.convert('L').getextrema()[0] < 128
        assert sha256(image.indirect_reference.get_object().get_data()).hexdigest() == hashes[i]
    return dict(bytes=path.stat().st_size, pages=count, width_pt=w, height_pt=h)


def mixed_exam(page, text):
    rows = page.locator('#words').input_value()
    assert sha256(rows.encode()).hexdigest() == LESSON_9_READINGS, 'Lesson 9 character/reading mismatch'
    expected = [line.split() for line in rows.splitlines()]
    assert ''.join(char for char, _ in expected) == text
    page.locator('#type').select_option('mixed')
    page.locator('#generate').click()
    pages = page.locator('#pages')
    questions = pages.locator('.question')
    expect(questions).to_have_count(len(expected))
    for answers, filename in [(False, 'exam-sheet.png'), (True, 'exam-answer.png')]:
        if answers:
            page.locator('#answers').click()
        for i, (char, reading) in enumerate(expected):
            row = questions.nth(i)
            character_blank = i % 2 == 0
            expect(row.locator('.question-type')).to_have_text('寫國字' if character_blank else '寫注音')
            assert row.locator('.character').text_content() == (char if answers or not character_blank else '　')
            assert row.locator('.reading').text_content() == (reading if answers or character_blank else '＿＿＿')
        pages.screenshot(path=OUT / filename, animations='disabled')
    return dict(questions=len(expected), pages=pages.locator('.sheet').count())


def exercise(page, base, course, kind, lessons, target, missing_term):
    page.goto(base + MANAGER)
    source = page.locator('#curriculum-manager')
    for field, key in FIELDS.items():
        source.locator(f'[data-field={field}]').select_option(str(course[key]))
    edition = source.locator('[data-field=edition]').input_value()
    if missing_term:
        expect(source.locator('[data-field=semester] option[value="2"]')).to_have_js_property('disabled', True)
        expect(source.locator('[data-unavailable]')).to_be_visible()
        expect(source.locator('[data-unavailable]')).to_contain_text('115 學年度下學期尚未收錄')
    numbers = [str(lesson['number']) for lesson in lessons]
    for number in numbers:
        source.locator(f'[data-list] input[value="{number}"]').check()
    if course['original']:
        expect(source.locator('[data-origin]')).to_contain_text('非出版社指定生字')
        expect(source.locator('[data-recognition]')).to_be_hidden()
    words = []
    if kind == 'extension':
        # Include distinct words in reverse order to detect accidental sorting or flattening.
        words = list(dict.fromkeys(lesson['gardenWords'][j] for j in range(2) for lesson in lessons))[::-1]
        for word in words:
            source.get_by_label(word, exact=True).check()
        text = '\n'.join(words)
    else:
        source.locator('[data-kind]').select_option(kind)
        text = ''.join(dict.fromkeys(c['character'] for lesson in lessons for c in lesson['characters']
                                     if c['kind'] == kind))
        expect(source.locator(f'[data-{kind}]')).to_have_text(text)
    source.locator(f'[data-apply={target}]').click()
    expect(page).to_have_url(base + f'/tools/chinese-{target}/')
    card = page.locator('.lesson-summary')
    origin = '字樹自編練習' if course['original'] else '課本教材'
    semester = '上' if course['semester'] == 1 else '下'
    for label in [course['publisher'], f"{course['academicYear']} 學年度",
                  f"{course['grade']} 年級{semester}學期", origin,
                  '、'.join(f"第 {l['number']} 課｜{l.get('title') or '課名待確認'}" for l in lessons)]:
        expect(card).to_contain_text(label)
    kind_label = {'extension': '所選詞語', 'recognition': '認讀字',
                  'writing': '主題練習字' if course['original'] else '習寫字'}[kind]
    count_label = f'{len(words)} 詞／' if words else ''
    expect(card).to_contain_text(f'{kind_label} · {count_label}{len(text.replace(chr(10), ""))} 字')
    if target == 'worksheet':
        expect(page.locator('#zh-input')).to_have_value(text)
    else:
        rows = page.locator('#words').input_value().splitlines()
        assert [row.split()[0] for row in rows] == (words or list(text))
    card.get_by_role('button', name='修改選課').click()
    picker = page.locator(PICKERS[target])
    for field, key in FIELDS.items():
        expect(picker.locator(f'[data-field={field}]')).to_have_value(str(course[key]))
    expect(picker.locator('[data-field=edition]')).to_have_value(edition)
    expect(picker.locator('[data-kind]')).to_have_value(kind)
    assert picker.locator('[data-list] :checked').evaluate_all('els => els.map(e => e.value)') == numbers
    assert sorted(picker.locator('[data-extensions] label:has(:checked)').all_text_contents()) == sorted(words)
    if kind != 'extension':
        expect(picker.locator(f'[data-{kind}]')).to_have_text(text)
    if (course['publisher'], course['academicYear'], course['grade'], numbers) == ('康軒', 115, 2, ['9']):
        return worksheet_pdf(page, text) if target == 'worksheet' else mixed_exam(page, text)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    parser.add_argument('--baseline-catalog', action='store_true')
    parser.add_argument('--channel', default='chrome')
    args = parser.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    with loopback(args.directory.resolve()) as base, sync_playwright() as pw:
        browser = pw.chromium.launch(channel=args.channel)
        with browser.new_context(locale='zh-TW', viewport={'width': 1280, 'height': 900}) as context:
            unexpected = []
            def local_only(route):
                if route.request.url.startswith(base + '/') and route.request.method == 'GET':
                    route.continue_()
                else:
                    unexpected.append((route.request.method, route.request.url))
                    route.abort()
            context.route('**/*', local_only)
            if args.baseline_catalog:
                use_baseline_catalog(context, args.directory)
            context.on('page', lambda page: page.on('pageerror', lambda error: unexpected.append(str(error))))
            page = context.new_page()
            page.goto(base + MANAGER)
            courses = page.evaluate("async () => (await import('/lesson-catalog.js')).includedCourses()")
            keys = {(c['publisher'], c['grade'], c['academicYear'], c['semester']) for c in courses}
            assert {k[0] for k in keys} == {'康軒', '南一', '翰林'}
            assert {k[1] for k in keys} == set(range(1, 7))
            assert {k[2:] for k in keys} == {(114, 2), (115, 1)}
            checks, products, missing = [], {}, set()
            for course in courses:
                key = (course['publisher'], course['grade'], course['academicYear'], course['semester'])
                assert course['original'] == (key[2:] == (114, 2))
                kind, lessons = plan(course)
                missing_term = key[2:] == (115, 1) and (*key[:2], 115, 2) not in keys
                for target in PICKERS:
                    try:
                        output = exercise(page, base, course, kind, lessons, target, missing_term)
                    except Exception as exc:
                        exc.add_note(f'{key} {kind} → {target}, URL={page.url}, errors={unexpected}')
                        raise
                    if output:
                        products[target] = output
                    checks.append(dict(publisher=key[0], grade=key[1], year=key[2], semester=key[3],
                                       source='original-practice' if course['original'] else 'textbook',
                                       lessons=[l['number'] for l in lessons], kind=kind, target=target))
                if missing_term:
                    missing.add(key[:2])
            assert not unexpected, unexpected
            assert {c['kind'] for c in checks} == {'writing', 'recognition', 'extension'}
            assert {len(c['lessons']) for c in checks} >= {1, 2}
            assert missing and products.keys() == PICKERS.keys()
            receipt = dict(browser=browser.version, editions=len(keys), catalog_lessons=sum(
                len(c['lessons']) for c in courses), transfers=len(checks), absent_semesters=len(missing),
                kinds=dict(Counter(c['kind'] for c in checks)), products=products, cases=checks)
            (OUT / 'matrix.json').write_text(json.dumps(receipt, ensure_ascii=False, indent=2) + '\n', encoding='utf8')
            print(json.dumps({k: v for k, v in receipt.items() if k != 'cases'}, ensure_ascii=False))
        browser.close()


if __name__ == '__main__':
    main()
