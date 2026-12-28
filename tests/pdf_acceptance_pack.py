"""Capture anonymous PDFs from the built Hub using Chrome and write a local receipt.

Install playwright, pypdf, pypdfium2 and Pillow. Then run:
  python -B -X utf8 tests/pdf_acceptance_pack.py BUILD chrome --out TEMP_DIRECTORY
"""

import argparse
import base64
import hashlib
import json
import re
import unicodedata
from contextlib import closing
from io import BytesIO
from itertools import combinations
from pathlib import Path
from time import monotonic

import pypdfium2 as pdfium
from PIL import Image, ImageChops
from playwright.sync_api import expect, sync_playwright
from pypdf import PdfReader
from pypdfium2.raw import FPDF_PAGEOBJ_IMAGE

from english_word_art import WORDS, serve


A4 = (595.28, 841.89)
LIMIT_SECONDS = 120
CHINESE = [('白草日', ['ㄅㄞˊ', 'ㄘㄠˇ', 'ㄖˋ']), ('牛土月', ['ㄋㄧㄡˊ', 'ㄊㄨˇ', 'ㄩㄝˋ'])]
# Two ten-character words leave room for eight questions, so the ninth starts a
# second sheet. They exercise the longest word on both sheets and the other rows provide all four written tone marks.
EXAM = [
    ('彩虹', ('ㄘㄞˇ', 'ㄏㄨㄥˊ')), ('葉', ('ㄧㄝˋ',)),
    ('嗎', ('˙ㄇㄚ',)), ('瓜', ('ㄍㄨㄚ',)), 
    ('鷹鷺魚鹿松泉竹石風山', ('ㄧㄥ', 'ㄌㄨˋ', 'ㄩˊ', 'ㄌㄨˋ', 'ㄙㄨㄥ',
                                  'ㄑㄩㄢˊ', 'ㄓㄨˊ', 'ㄕˊ', 'ㄈㄥ', 'ㄕㄢ')),
    ('鳥', ('ㄋㄧㄠˇ',)), ('兔', ('ㄊㄨˋ',)), ('星', ('ㄒㄧㄥ',)),
    ('山風石竹泉松鹿魚鷺鷹', ('ㄕㄢ', 'ㄈㄥ', 'ㄕˊ', 'ㄓㄨˊ', 'ㄑㄩㄢˊ',
                                  'ㄙㄨㄥ', 'ㄌㄨˋ', 'ㄩˊ', 'ㄌㄨˋ', 'ㄧㄥ')),
]
HAN = r'[\u3400-\u9fff]'
ZHUYIN = r'[\u3105-\u312fˊˇˋ˙]'
FIRST_SHEET = 8
ENGLISH_ANSWERS = re.compile(r'\b(?:' + '|'.join(WORDS) + r')\b|\.webp', re.I)


def capture(page, button):
    """Use the actual print button, replacing only the OS print dialog."""
    page.evaluate('window.printCalls = 0')
    page.locator(button).tap()
    page.wait_for_function('() => window.printCalls === 1')
    return page.pdf(prefer_css_page_size=True, print_background=True)


def record_pdf(out, manifest, name, data, page_count, check):
    path = out / f'{name}.pdf'
    path.write_bytes(data)
    record = {'filename': path.name, 'sha256': hashlib.sha256(data).hexdigest(),
              'status': 'FAIL', 'pages': None, 'page_sizes_pt': [], 'previews': [],
              'checks': {}}
    manifest['pdfs'].append(record)
    reader = PdfReader(BytesIO(data))
    sizes = [(float(p.mediabox.width), float(p.mediabox.height)) for p in reader.pages]
    record.update(pages=len(sizes), page_sizes_pt=sizes)
    with pdfium.PdfDocument(data) as document:
        rasters = []
        for index in range(len(document)):
            with closing(document[index]) as sheet:
                bitmap = sheet.render(scale=2)
                image = bitmap.to_pil().convert('RGB')
                bitmap.close()
            preview = f'{name}-page-{index + 1}.png'
            image.save(out / preview, compress_level=1)
            record['previews'].append(preview)
            rasters.append(image)
        assert len(sizes) == len(rasters) == page_count, f'{name}: expected {page_count} pages, got {sizes}'
        assert all(abs(w - A4[0]) < 2 and abs(h - A4[1]) < 2 for w, h in sizes), sizes
        record['checks']['a4_and_page_count'] = 'PASS'
        record['checks'].update(check(reader, document, rasters))
    record['status'] = 'PASS'


def raster_box(image, size, box, pad=0):
    """Convert a PDF box with a bottom-left origin to raster coordinates."""
    width, height = size
    left, bottom, right, top = box
    assert 0 <= left < right <= width and 0 <= bottom < top <= height, f'clipped box {box}'
    return tuple(round(value) for value in (
        left * image.width / width - pad, (height - top) * image.height / height - pad,
        right * image.width / width + pad, (height - bottom) * image.height / height + pad,
    ))


def dark_mask(image, threshold):
    return image.convert('L').point(lambda value: 255 if value < threshold else 0)


def ink(mask):
    return mask.histogram()[255]


def check_shape(sample, reference, threshold, required):
    """Measure both missing and unexpected ink against a reference mask."""
    size = (72, 72)
    actual = dark_mask(sample.resize(size, Image.Resampling.LANCZOS), threshold)
    expected = dark_mask(reference.resize(size, Image.Resampling.LANCZOS), threshold)
    common = ink(ImageChops.darker(actual, expected))
    ratio = common / max(ink(expected), ink(actual), 1)
    assert ratio >= required, f'ink shape match {ratio:.2f} < {required:.2f}'
    return round(ratio, 3)


def image_boxes(sheet):
    return [obj.get_bounds() for obj in sheet.get_objects(filter=[FPDF_PAGEOBJ_IMAGE])]


def assert_disjoint(boxes, tolerance=0):
    for a, b in combinations(boxes, 2):
        overlap_x = min(a[2], b[2]) - max(a[0], b[0])
        overlap_y = min(a[3], b[3]) - max(a[1], b[1])
        assert overlap_x <= tolerance or overlap_y <= tolerance, f'overlapping boxes: {a}, {b}'


# Only measure the rendered page and obtain independent SVG reference pixels.
# The sheet is read from the background renderer. Its PDF comes from Download PDF.
WORKSHEET_LAYOUT = """async () => {
    const sheet = document.querySelector('.sheet-page');
    const paper = sheet.getBoundingClientRect();
    const rect = el => {
        const r = el.getBoundingClientRect();
        return [(r.left - paper.left) / paper.width, (r.top - paper.top) / paper.height,
                (r.right - paper.left) / paper.width, (r.bottom - paper.top) / paper.height];
    };
    const measure = node => {
        const range = document.createRange();
        range.selectNodeContents(node);
        return {text: node.textContent, box: rect(node), textBox: rect(range)};
    };
    return Promise.all([...sheet.querySelectorAll('.char-col:has(.char-text img)')].map(async col => {
        const glyph = col.querySelector('.char-text img');
        await glyph.decode();
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 96;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, 96, 96);
        ctx.drawImage(glyph, 0, 0, 96, 96);
        return {char: glyph.alt, glyph: rect(glyph), reference: canvas.toDataURL().split(',')[1],
                symbols: [...col.querySelectorAll('.zhuyin-symbols > div')].map(measure),
                tones: [...col.querySelectorAll('.zhuyin-tone')].map(measure),
                phoneticLane: rect(col.querySelector('.zhuyin-box')),
                header: rect(col.querySelector('.sec-header')),
                grid: rect(col.querySelectorAll('.practice-cell')[2])};
    }));
}"""


def check_worksheet(document, image, layout, characters, readings, grid):
    with closing(document[0]) as sheet:
        (box,) = image_boxes(sheet)  # The download has one raster image for the entire sheet.
        left, top, right, bottom = raster_box(image, sheet.get_size(), box)
    assert ''.join(col['char'] for col in layout) == characters, layout

    def crop(relative):
        x1, y1, x2, y2 = relative
        assert 0 <= x1 < x2 <= 1 and 0 <= y1 < y2 <= 1, relative
        return image.crop((round(left + x1 * (right - left)), round(top + y1 * (bottom - top)),
                           round(left + x2 * (right - left)), round(top + y2 * (bottom - top))))

    glyph_matches = []
    tone_ink = []
    grid_ink = []
    for col, reading in zip(layout, readings):
        with Image.open(BytesIO(base64.b64decode(col['reference']))) as reference:
            glyph_matches.append(check_shape(crop(col['glyph']), reference, 110, 0.65))
        symbols, tones = col['symbols'], col['tones']
        assert ''.join(item['text'] for item in symbols + tones) == reading, col['char']
        header = col['header']
        assert_disjoint([col['glyph'], *(item['box'] for item in symbols + tones)], 0.002)
        for item in symbols + tones:
            x1, y1, x2, y2 = item['box']
            assert header[0] <= x1 < x2 <= header[2] and header[1] <= y1 < y2 <= header[3], item
            lane = col['phoneticLane']
            text_left, _, text_right, _ = item['textBox']
            assert lane[0] < text_left < text_right < lane[2], (
                f'worksheet reading touches grid: {item["text"]}, {item["textBox"]}, lane {lane}')
            mark = dark_mask(crop(item['box']), 155)
            count = ink(mark)
            assert count >= (2 if item in tones else 6), f"missing worksheet ink: {item['text']}"
            if item in tones:
                tone_ink.append(count)
        x1, y1, x2, y2 = col['grid']
        border = crop((x1 + (x2 - x1) / 8, y2 - 0.002, x2 - (x2 - x1) / 8, y2 + 0.002))
        assert ink(dark_mask(border, 210)) >= 20, 'missing worksheet grid border'
        cell = crop(col['grid'])
        w, h = cell.size
        # Sample the horizontal interior rule away from both borders and the vertical rule.
        center = dark_mask(cell.crop((w // 8, h // 2 - 2, 3 * w // 8, h // 2 + 3)), 210)
        count = ink(center)
        assert (count >= 4) == (grid == 'tian'), f'{grid}: unexpected interior grid ink {count}'
        grid_ink.append(count)
    return {'glyph_shape_matches': glyph_matches, 'zhuyin_tone_ink_pixels': tone_ink,
            'worksheet_grid': grid, 'grid_ink_pixels': grid_ink, 'worksheet_boxes_fit': 'PASS'}


def reject_mutation(manifest, name, check, message):
    try:
        check()
    except AssertionError as failure:
        assert message in str(failure), f'{name}: unexpected failure: {failure}'
        manifest['mutations'][name] = {'status': 'FAIL', 'expected': True, 'reason': str(failure)}
    else:
        raise AssertionError(f'test accepted mutation: {name}')


def worksheet(page, base, out, manifest):
    held = []
    page.route('**/zh-worksheet/db_core.js', lambda route: held.append(route))
    page.goto(base + '/tools/chinese-worksheet/', wait_until='domcontentloaded')
    page.locator('[data-source=custom]').tap()
    editor = page.locator('#zh-input')
    editor.fill(CHINESE[0][0])
    page.wait_for_function("() => !!document.querySelector('.zh-engine')?.contentDocument?.querySelector('script[src$=\"db_core.js\"]')")
    assert len(held) == 1, f'expected one held dictionary request, got {len(held)}'
    button = page.locator('#zh-download')
    expect(button).to_be_disabled()
    page.wait_for_timeout(700)  # Deliberately exercise a still-pending local request.
    expect(button).to_be_disabled()
    held[0].continue_()
    expect(page.locator('.zh-status')).not_to_contain_text('正在載入國字工具')
    manifest['slow_load'] = {'request': 'zh-worksheet/db_core.js', 'held_ms': 700,
                             'output_disabled_while_pending': True}
    frame = page.frame_locator('.zh-engine')
    previous = None
    for (chars, readings), grid, version in zip(CHINESE, ['tian', 'square'], ['before', 'after']):
        editor.fill(chars)
        page.locator('#zh-grid').select_option(grid)
        expect(button).to_be_disabled()
        # The Chinese editor delays the engine startup while parents type.
        page.locator('#zh-generate').tap()
        expect(button).to_be_enabled(timeout=20000)
        layout = frame.locator('.sheet-page').evaluate('() => (' + WORKSHEET_LAYOUT + ')()')
        with page.expect_download(timeout=25000) as download:
            button.tap()
        data = Path(download.value.path()).read_bytes()
        record_pdf(out, manifest, f'worksheet-360-{version}', data, 1,
                   lambda _, doc, pixels: check_worksheet(doc, pixels[0], layout, chars, readings, grid))
        if previous is not None:
            old_data, old_preview = previous
            with pdfium.PdfDocument(old_data) as old_doc, Image.open(old_preview) as old_pixels:
                reject_mutation(manifest, 'stale_worksheet_pdf',
                                lambda: check_worksheet(old_doc, old_pixels, layout, chars, readings, grid),
                                'ink shape match')
        previous = (data, out / f'worksheet-360-{version}-page-1.png')


# The arrangement of a mixed paper is random, so the PDF is compared with the blanks the page drew.
MIXED_ASKS = []


def exam_text(reader, mode, answers):
    for index, sheet in enumerate(reader.pages):
        text = re.sub(r'\s+', '', sheet.extract_text())
        # Chrome can map some Han glyphs to their equivalent Kangxi radicals.
        # Limit normalization to radicals so the neutral-tone dot is preserved.
        text = re.sub(r'[\u2e80-\u2fdf]', lambda match: unicodedata.normalize('NFKC', match[0]), text)
        assert ('國語詞語測驗・答案' in text) == answers, 'wrong exam version in PDF'
        # Split at printed question labels and verify that both ends of each
        # question are on the expected sheet, including the ten-character row.
        rows = re.split(r'(\d+)\.(寫國字寫注音|寫國字|寫注音)', text.split('共9題', 1)[0])
        expected = EXAM[FIRST_SHEET:] if index else EXAM[:FIRST_SHEET]
        assert len(rows) == 1 + 3 * len(expected), f'wrong question count on sheet {index + 1}: {rows}'
        for position, (word, readings) in enumerate(expected):
            asks = MIXED_ASKS[index * FIRST_SHEET + position] if mode == 'mixed' else [mode == 'zhuyin'] * len(word)
            number, label, body = rows[1 + 3 * position:4 + 3 * position]
            assert int(number) == index * FIRST_SHEET + position + 1, number
            assert label == ('寫國字' if False in asks else '') + ('寫注音' if True in asks else ''), (mode, position, label)
            characters = ''.join(re.findall(HAN, body))
            sounds = ''.join(re.findall(ZHUYIN, body))
            assert characters == ''.join(char for char, ask in zip(word, asks) if answers or ask), f'wrong characters: {body}'
            assert sounds == ''.join(reading for reading, ask in zip(readings, asks) if answers or not ask), f'wrong readings: {body}'
            if answers:
                pairs = ''.join(reading + char for reading, char in zip(readings, word))
                assert ''.join(re.findall(f'{HAN}|{ZHUYIN}', body)) == pairs, f'wrong answer pairs: {body}'


def check_exam(reader, document, rasters, mode, answers):
    exam_text(reader, mode, answers)
    tones = []
    fixture_characters = set(''.join(word for word, _ in EXAM))
    for index, image in enumerate(rasters):
        with closing(document[index]) as sheet, closing(sheet.get_textpage()) as text:
            size = sheet.get_size()
            bounds = []
            for offset in range(text.count_chars()):
                symbol = text.get_text_range(offset, 1)
                is_reading = bool(re.fullmatch(ZHUYIN, symbol))
                if not is_reading and unicodedata.normalize('NFKC', symbol) not in fixture_characters:
                    continue
                box = text.get_charbox(offset)
                # A 1px rounding allowance preserves subpixel strokes such as ㄧ.
                count = ink(dark_mask(image.crop(raster_box(image, size, box, pad=1)), 160))
                assert count >= 2, f'missing exam ink: {symbol}'
                if symbol in 'ˊˇˋ˙':
                    tones.append(symbol)
                bounds.append(box)
            assert_disjoint(bounds, tolerance=0.65)
    if answers or mode == 'character':
        assert set(tones) == set('ˊˇˋ˙'), tones
    return {'question_content_and_page_assignment': 'PASS', 'separate_answer_version': 'PASS',
            'character_zhuyin_ink_and_bounds': 'PASS', 'visible_tones': sorted(set(tones))}


def exam(page, base, out, manifest, mode):
    page.goto(base + '/tools/chinese-exam/', wait_until='domcontentloaded')
    expect(page.locator('#word-exam-panel')).to_have_attribute('data-private-root', 'exam')
    page.evaluate('window.EduFamilyLearning?.ready')
    custom = page.locator('[data-source=custom]')
    custom.tap()
    expect(custom).to_have_attribute('aria-pressed', 'true')
    material = '\n'.join(f"{word} {' '.join(readings)}" for word, readings in EXAM)
    page.locator('#words').fill(material)
    page.locator('#type').select_option(mode)
    expect(page.locator('#words')).to_have_value(material)
    page.locator('#generate').tap()
    expect(page.locator('#status')).to_contain_text('已產生 9 題')
    if mode == 'mixed':
        MIXED_ASKS[:] = [[text == '＿＿＿' for text in row.locator('.reading').all_text_contents()]
                         for row in page.locator('#pages .question').all()]
        assert len({ask for row in MIXED_ASKS for ask in row}) == 2, MIXED_ASKS
    for role in ('child', 'answers'):
        page.locator(f'#{role}').tap()
        data = capture(page, '#print')
        record_pdf(out, manifest, f'exam-{mode}-{role}-360', data, 2,
                   lambda reader, doc, pixels: check_exam(reader, doc, pixels, mode, role == 'answers'))
    if mode == 'character':
        page.locator('#child').tap()
        page.locator('.question .character').first.evaluate('(element, char) => element.textContent = char',
                                                            EXAM[0][0][0])
        leaked = PdfReader(BytesIO(capture(page, '#print')))
        reject_mutation(manifest, 'exam_answers_mixed_into_student',
                        lambda: exam_text(leaked, mode, False), 'wrong characters')


def english(page, base, out, manifest, build, tool, button, spelling):
    page.goto(f'{base}/tools/{tool}/', wait_until='domcontentloaded')
    page.get_by_role('button', name=button, exact=True).tap()
    expect(page.locator('#dictation-print')).to_be_enabled(timeout=15000)
    data = capture(page, '#dictation-print')

    def check(reader, document, rasters):
        matches = {}
        for index, image in enumerate(rasters):
            text = reader.pages[index].extract_text()
            words = list(WORDS)[index * 6:(index + 1) * 6]
            if spelling:
                assert not ENGLISH_ANSWERS.search(text), 'English answers leaked to the student PDF'
                numbers = [int(n) for n in re.findall(r'(?m)^\s*(\d+)\.', text)]
                assert numbers == list(range(index * 6 + 1, index * 6 + 7)), numbers
            else:
                assert ENGLISH_ANSWERS.findall(text) == words, text
            with closing(document[index]) as sheet:
                boxes = image_boxes(sheet)
                assert len(boxes) == 6, f'{tool} sheet {index + 1}: {len(boxes)} image objects'
                assert_disjoint(boxes)
                boxes.sort(key=lambda box: (-round(box[3] / 5), box[0]))
                for word, box in zip(words, boxes):
                    expected_pt = (26 if spelling else 30) * 72 / 25.4
                    assert abs(box[2] - box[0] - expected_pt) < 1 and abs(box[3] - box[1] - expected_pt) < 1, box
                    with Image.open(build / 'assets' / f'word-{word}.webp') as reference:
                        matches[word] = check_shape(image.crop(raster_box(image, sheet.get_size(), box)),
                                                    reference, 205, 0.80)
        return {'image_ink_matches_by_word': matches, 'six_intact_items_per_page': 'PASS',
                'printed_english': 'no student answers' if spelling else 'matches card labels'}

    record_pdf(out, manifest, f'{tool}-390', data, 2, check)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('build', type=Path)
    parser.add_argument('channel')
    parser.add_argument('--out', required=True, type=Path)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    start = monotonic()
    manifest = {'status': 'FAIL', 'channel': args.channel, 'viewports': [360, 390],
                'webkit': {'status': '未執行', 'reason': 'pack 未使用 WebKit'},
                'pdfs': [], 'failures': {}, 'mutations': {}}
    try:
        with serve(args.build) as base, sync_playwright() as pw:
            if not Path(pw.webkit.executable_path).is_file():
                manifest['webkit']['reason'] = '未安裝 Playwright WebKit'
            browser = pw.chromium.launch(**({} if args.channel == 'chromium' else {'channel': args.channel}))
            cases = [
                ('worksheet', 360, worksheet, ()),
                *(('exam-' + mode, 360, exam, (mode,)) for mode in ('character', 'zhuyin', 'mixed')),
                ('english-flashcards', 390, english,
                 (args.build, 'english-flashcards', '看圖認單字（12 字）', False)),
                ('english-spelling', 390, english,
                 (args.build, 'english-spelling', '看圖拼字範例（12 字）', True)),
            ]
            for name, width, run, params in cases:
                case_start = monotonic()
                context = browser.new_context(viewport={'width': width, 'height': 844}, is_mobile=True,
                                              has_touch=True, locale='zh-TW', service_workers='block',
                                              reduced_motion='reduce')
                try:
                    context.route('**/*', lambda route: route.continue_()
                                  if route.request.url.startswith(base + '/') else route.abort())
                    context.add_init_script('window.print = () => { window.printCalls += 1; };')
                    context.set_default_timeout(7000)
                    page = context.new_page()
                    run(page, base, args.out, manifest, *params)
                except Exception as error:
                    manifest['failures'][name] = f'{type(error).__name__}: {error}'
                finally:
                    context.close()
                print(f'{name}: {"FAIL" if name in manifest["failures"] else "PASS"} '
                      f'({monotonic() - case_start:.1f}s)', flush=True)
            browser.close()
    except Exception as error:
        manifest['failures']['runner'] = f'{type(error).__name__}: {error}'
    finally:
        manifest['elapsed_seconds'] = round(monotonic() - start, 2)
        if manifest['elapsed_seconds'] >= LIMIT_SECONDS:
            manifest['failures']['runtime'] = f'exceeded {LIMIT_SECONDS}s'
        if not manifest['failures']:
            manifest['status'] = 'PASS'
        (args.out / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n',
                                               encoding='utf-8')
    for case, error in manifest['failures'].items():
        print(f'{case}: {error}')
    print(f'{manifest["status"]}: {len(manifest["pdfs"])} PDFs in {manifest["elapsed_seconds"]}s')
    return int(manifest['status'] != 'PASS')


if __name__ == '__main__':
    raise SystemExit(main())
