"""Check real catalog selections and their printable output on a loopback build."""
import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import unicodedata

from playwright.sync_api import expect, sync_playwright
from pypdf import PdfReader

from r11p_curriculum import materials
from r11ux_curriculum_private_helper import loopback
from ux300_cur01_repro import use_baseline_catalog


OUT = Path(__file__).resolve().parents[1] / 'artifacts/ux300-cur/cur10-outputs'
MANAGER = '/workbench/#curriculum-management'
FIELDS = {'publisher': 'publisher', 'year': 'academicYear', 'grade': 'grade', 'semester': 'semester'}
PICKERS = {'worksheet': '.zh-picker', 'exam': '#exam-picker'}
ORIGINS = {'textbook': '課本教材', 'original-practice': '字樹自編練習', 'user-imported': '自備教材'}
# UTF-8, LF-separated character/reading pairs from the reviewed CUR-01 example.
LESSON_9_READINGS = '24714b11b078d672f2cdd60395616d5a35441617e45c12d02bcbb8ac7cdd0c8d'


def plan(course, count):
    lessons = sorted(course['lessons'], key=lambda lesson: lesson['number'])
    if course['original']:
        kind = 'writing' if course['grade'] == 1 else 'extension'
    elif count == 1 and (course['publisher'], course['grade']) == ('康軒', 2):
        lesson, = [item for item in lessons if item['number'] == 9]
        assert unicodedata.normalize('NFKC', lesson['title']) == '大象有多重?'
        return 'writing', [lesson]
    else:
        recognition = [lesson for lesson in lessons if any(c['kind'] == 'recognition'
                       for c in lesson['characters'])]
        if recognition and count == 2:
            first = recognition[0]
            return 'both', sorted([first, next(l for l in lessons if l != first)], key=lambda l: l['number'])
        kind = 'recognition' if recognition else 'writing'
    if kind == 'extension':
        eligible = [lesson for lesson in lessons if lesson.get('gardenWords')]
    else:
        eligible = [lesson for lesson in lessons if any(c['kind'] == kind for c in lesson['characters'])]
    assert len(eligible) >= count, (course['publisher'], course['grade'], kind, count)
    return kind, eligible[:count]


def read_a4(path, count):
    data = path.read_bytes()
    assert data.startswith(b'%PDF-') and len(data) > 1000, path
    pdf = PdfReader(path)
    assert len(pdf.pages) == count > 0, (path.name, len(pdf.pages), count)
    sizes = [(float(p.mediabox.width), float(p.mediabox.height)) for p in pdf.pages]
    assert all(abs(w - 595.28) < 2 and abs(h - 841.89) < 2 for w, h in sizes), sizes
    return pdf, dict(file=path.name, bytes=len(data), sha256=sha256(data).hexdigest(),
                     pages=count, page_sizes_pt=sizes)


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
    pdf, result = read_a4(path, count)
    assert engine.locator('body').evaluate('() => capturedPages') == list(range(count))
    hashes = engine.locator('body').evaluate('() => Promise.all(jpegHashes)')
    assert len(hashes) == count
    for i, sheet in enumerate(pdf.pages):
        # jsPDF shares the resource dictionary; inspect the image actually painted here.
        name, = [args[0] for args, op in sheet.get_contents().operations if op == b'Do']
        image = sheet.images[name]
        assert image.image.width > 1000 and image.image.convert('L').getextrema()[0] < 128
        assert sha256(image.indirect_reference.get_object().get_data()).hexdigest() == hashes[i]
    return {'worksheet': dict(result, method='download', preview_pages_matched=count,
                              embedded_jpegs_matched=count, characters=len(preview_chars))}


def compact(text):
    # Chromium's PDF font maps can extract CJK radicals instead of their unified characters.
    return ''.join(unicodedata.normalize('NFKC', text).replace('⻑', '長').split())


def exam_pdf(page, expected, answers):
    name = 'exam-answer' if answers else 'exam-sheet'
    path = OUT / f'{name}-kangxuan-g2-l9.pdf'
    page.pdf(path=path, format='A4', print_background=True, prefer_css_page_size=True)
    pdf, result = read_a4(path, page.locator('#pages .sheet').count())
    assert len(pdf.pages) == 1
    per_page = []
    for i, sheet in enumerate(pdf.pages):
        title = '國語詞語測驗・答案 康軒版 二年級上學期 第 9 課 家長答案 請與孩子考卷分開列印' if answers else '國語詞語測驗 康軒版 二年級上學期 第 9 課 姓名＿＿＿＿＿＿＿＿ 日期＿＿＿＿＿＿＿＿'
        content = ['字樹花園 · 字樹學習園地 · wordtreegarden.com', title]
        rows = expected
        for number, (char, reading) in enumerate(rows, start=1):
            character_blank = number % 2 == 1
            content.extend([f'{number}.', '寫國字' if character_blank else '寫注音',
                            reading if character_blank or answers else '＿＿＿',
                            char if not character_blank or answers else '　'])
        content.append(f'共 18 題 ・ 第 1 頁，共 1 頁')
        assert compact(sheet.extract_text()) == compact(''.join(content)), (path.name, i + 1)
        per_page.append(len(rows))
    return dict(result, method='chromium-print-css', questions=len(expected), questions_per_page=per_page)


def mixed_exam(page, text):
    rows = page.locator('#words').input_value()
    assert sha256(rows.encode()).hexdigest() == LESSON_9_READINGS, 'Lesson 9 character/reading mismatch'
    expected = [line.split() for line in rows.splitlines()]
    assert len(expected) == 18
    assert ''.join(char for char, _ in expected) == text
    page.locator('#type').select_option('mixed')
    page.locator('#generate').click()
    pages = page.locator('#pages')
    questions = pages.locator('.question')
    expect(questions).to_have_count(len(expected))
    products = {}
    kinds = questions.locator('.question-type').all_text_contents()
    assert abs(kinds.count('寫國字') - kinds.count('寫注音')) <= 4, kinds
    for answers, name in [(False, 'exam-sheet'), (True, 'exam-answer')]:
        if answers:
            page.locator('#answers').click()
        for i, (char, reading) in enumerate(expected):
            row = questions.nth(i)
            character_blank = kinds[i] == '寫國字'
            expect(row.locator('.question-type')).to_have_text('寫國字' if character_blank else '寫注音')
            assert row.locator('.character').text_content() == (char if answers or not character_blank else '　')
            assert row.locator('.reading').text_content() == (reading if answers or character_blank else '＿＿＿')
        pages.screenshot(path=OUT / f'{name}.png', animations='disabled')
        products[name] = exam_pdf(page, expected, answers)
    return products


def exercise(page, base, course, kind, lessons, target, source_type, missing_term=False):
    page.goto(base + MANAGER)
    source = page.locator('#curriculum-manager')
    for field, key in FIELDS.items():
        source.locator(f'[data-field={field}]').select_option(str(course[key]))
    edition_field = source.locator('[data-field=edition]')
    if source_type == 'user-imported':
        imported = edition_field.locator('option[value^="import:"]')
        expect(imported).to_have_count(1)
        edition_field.select_option(imported.get_attribute('value'))
    edition = edition_field.input_value()
    if missing_term:
        expect(source.locator('[data-field=semester] option[value="2"]')).to_have_js_property('disabled', True)
        expect(source.locator('[data-unavailable]')).to_be_visible()
        expect(source.locator('[data-unavailable]')).to_contain_text('115 學年度下學期尚未收錄')
    numbers = [str(lesson['number']) for lesson in lessons]
    for number in numbers:
        source.locator(f'[data-list] input[value="{number}"]').check()
    if source_type == 'original-practice':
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
                                     if kind == 'both' or c['kind'] == kind))
        if kind != 'both':
            expect(source.locator(f'[data-{kind}]')).to_have_text(text)
    source.locator(f'[data-apply={target}]').click()
    expect(page).to_have_url(base + f'/tools/chinese-{target}/')
    card = page.locator('.lesson-summary')
    selection = page.evaluate('window.matrixTransfer.selection')
    assert selection == dict(publisher=course['publisher'], academicYear=course['academicYear'],
                             grade=course['grade'], semester=course['semester'], editionId=edition,
                             catalogId=course['sourceVersion'], sourceType=source_type, contentKind=kind,
                             lessons=[dict(number=l['number'], title=l.get('title') or '') for l in lessons],
                             text=text, extensions=words), selection
    origin = ORIGINS[source_type]
    semester = '上' if course['semester'] == 1 else '下'
    for label in [course['publisher'], f"{course['academicYear']} 學年度",
                  f"{course['grade']} 年級{semester}學期", origin,
                  '、'.join(f"第 {l['number']} 課｜{l.get('title') or '課名待確認'}" for l in lessons)]:
        expect(card).to_contain_text(label)
    kind_label = {'extension': '所選詞語', 'recognition': '認讀字',
                  'both': '習寫字與認讀字', 'writing': '主題練習字' if source_type == 'original-practice' else '習寫字'}[kind]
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
    if kind in ('writing', 'recognition'):
        expect(picker.locator(f'[data-{kind}]')).to_have_text(text)
    if (course['publisher'], course['academicYear'], course['grade'], numbers) == ('康軒', 115, 2, ['9']):
        return worksheet_pdf(page, text) if target == 'worksheet' else mixed_exam(page, text)


def imported_cases(page, base):
    # Import through the manager with the same four filters as an existing textbook.
    page.goto(base + '/workbench/?materials=1#curriculum-management')
    manager = page.locator('#curriculum-manager')
    manager.locator('[data-json] > summary').click()
    manager.locator('[data-json-files]').set_input_files(materials('康軒', 'a', '木'))
    manager.locator('[data-json-import]').click()
    expect(manager.locator('[data-json-status]')).to_contain_text('已匯入 1 個')
    course, = page.evaluate("""async () =>
        (await import('/lesson-catalog.js')).readImportedLessonCatalog().courses""")
    lessons = course['lessons']
    assert [l['number'] for l in lessons] == [1, 2]
    assert [l['characters'] for l in lessons] == [[dict(character='木', kind='writing')],
                                                   [dict(character='雨', kind='recognition')]]
    cases = []
    for target in PICKERS:
        exercise(page, base, course, 'both', lessons, target, 'user-imported')
        cases.append(dict(source='user-imported', target=target, lessons=[1, 2], text='木雨',
                          publisher=course['publisher'], year=course['academicYear'], grade=course['grade'],
                          semester=course['semester'], kind='both', status='passed'))
    return cases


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
            page.add_init_script("""window.matrixTransfer =
                JSON.parse(sessionStorage.getItem('edu-lesson-tool-transfer-v1'));""")
            page.goto(base + MANAGER)
            courses = page.evaluate("async () => (await import('/lesson-catalog.js')).includedCourses()")
            keys = {(c['publisher'], c['grade'], c['academicYear'], c['semester']) for c in courses}
            expected_keys = {(p, g, y, s) for p in ('康軒', '南一', '翰林') for g in range(1, 7)
                             for y, s in [(115, 1), (114, 2)]}
            assert keys == expected_keys and len(courses) == len(keys)
            theoretical = len(expected_keys) * 2 * len(PICKERS)
            checks, products, missing, excluded = [], {}, [], []
            for course in courses:
                key = (course['publisher'], course['grade'], course['academicYear'], course['semester'])
                assert course['original'] == (key[2:] == (114, 2))
                source = 'original-practice' if course['original'] else 'textbook'
                edition = dict(publisher=key[0], grade=key[1], year=key[2], semester=key[3], source=source)
                for count, mode in [(1, 'single'), (2, 'multi')]:
                    if len(course['lessons']) < count:
                        excluded.extend(dict(edition, mode=mode, target=t, available_lessons=len(course['lessons']),
                                             reason='insufficient_lessons') for t in PICKERS)
                        continue
                    kind, lessons = plan(course, count)
                    assert len({l['number'] for l in lessons}) == count
                    for target in PICKERS:
                        check_missing = key[2:] == (115, 1) and count == 1 and target == 'worksheet'
                        try:
                            output = exercise(page, base, course, kind, lessons, target, source, check_missing)
                        except Exception as exc:
                            exc.add_note(f'{key} {mode} {kind} → {target}, URL={page.url}, errors={unexpected}')
                            raise
                        if check_missing:
                            assert (*key[:2], 115, 2) not in keys
                            missing.append(dict(publisher=key[0], grade=key[1], year=115, semester=2,
                                                disabled=True, notice='115 學年度下學期尚未收錄', status='passed'))
                        if output:
                            products.update(output)
                        checks.append(dict(edition, mode=mode, lessons=[l['number'] for l in lessons],
                                           kind=kind, target=target, status='passed'))
            imported = imported_cases(page, base)
            assert not unexpected, unexpected
            assert {c['kind'] for c in checks} == {'writing', 'recognition', 'both', 'extension'}
            assert len(missing) == 18 and products.keys() == {'worksheet', 'exam-sheet', 'exam-answer'}
            assert len(checks) == theoretical - len(excluded)
            receipt = dict(browser=browser.version, editions=len(keys), catalog_lessons=sum(
                len(c['lessons']) for c in courses), theoretical=theoretical, effective=theoretical-len(excluded),
                passed=len(checks), transfers=len(checks), excluded=excluded, absent_semesters=len(missing),
                imported_cases=imported, missing_cases=missing, kinds=dict(Counter(c['kind'] for c in checks)),
                products=products, physical_print='pending', cases=checks)
            (OUT / 'matrix.json').write_text(json.dumps(receipt, ensure_ascii=False, indent=2) + '\n', encoding='utf8')
            print(json.dumps({k: v for k, v in receipt.items() if k not in ('cases', 'missing_cases')}, ensure_ascii=False))
        browser.close()


if __name__ == '__main__':
    main()
