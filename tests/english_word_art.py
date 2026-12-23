import argparse
import hashlib
import json
import re
import threading
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from pathlib import Path

from PIL import Image
from playwright.sync_api import expect, sync_playwright
from pypdf import PdfReader


ROOT = Path(__file__).resolve().parents[1]
WORDS = dict(zip(
    'apple banana cat dog fish bird book pencil chair bus sun umbrella'.split(),
    '蘋果 香蕉 貓 狗 魚 鳥 書 鉛筆 椅子 公車 太陽 雨傘'.split(),
))
ART_REQUEST = '**/assets/word-*.webp'
DECODING = 'async images => Promise.all(images.map(async image => { await image.decode(); return [image.naturalWidth, image.naturalHeight]; }))'


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except ConnectionError:
            pass  # Navigating away can cancel in-flight requests.


@contextmanager
def serve(directory):
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=str(directory.resolve()))) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f'http://127.0.0.1:{server.server_port}'
        finally:
            server.shutdown()
            thread.join()


def check_manifest(hub):
    manifest = json.loads((ROOT / 'edu-hub/english-word-art-manifest.json').read_text(encoding='utf-8'))
    assert [item['word'] for item in manifest['items']] == list(WORDS), manifest['items']
    hashes = set()
    sw = (hub / 'sw.js').read_text(encoding='utf-8')
    precache = json.loads(re.search(r'^const PUBLIC = (\[.*\]);$', sw, re.M)[1])
    allowed = json.loads(re.search(r'^const allowed = new Set\((\[.*\])\);$', sw, re.M)[1])
    for item in manifest['items']:
        word = item['word']
        relative = f'assets/word-{word}.webp'
        assert item['src'] == '/' + relative
        assert item['zh'] == item['alt'] == WORDS[word]
        assert item['source'] == '本站原創生成'
        assert item['visualReview'] and item['ownerApproval'], word
        assert item['prompt'] and 1 <= item['generationAttempts'] <= 3
        asset = ROOT / 'edu-hub/site' / relative
        raw = asset.read_bytes()
        assert len(raw) == item['bytes'] <= 30_000, word
        digest = hashlib.sha256(raw).hexdigest()
        assert digest == item['sha256'] and digest not in hashes, word
        hashes.add(digest)
        with Image.open(BytesIO(raw)) as image:
            image.load()
            assert image.format == 'WEBP' and list(image.size) == item['size'] == [480, 480], word
            edges = ((0, 0, 480, 20), (0, 460, 480, 480), (0, 0, 20, 480), (460, 0, 480, 480))
            assert all(image.crop(edge).getextrema() == ((255, 255),) * 3 for edge in edges), word
        assert (hub / relative).read_bytes() == raw, word
        assert item['src'] in allowed and item['src'] not in precache, word


def check_mobile(page):
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')


def check_pdf(page, page_count):
    page.emulate_media(media='print')
    try:
        pdf = PdfReader(BytesIO(page.pdf(prefer_css_page_size=True)))
    finally:
        page.emulate_media(media='null')
    assert len(pdf.pages) == page_count, len(pdf.pages)
    for sheet in pdf.pages:
        assert abs(float(sheet.mediabox.width) - 595.28) < 2, sheet.mediabox
        assert abs(float(sheet.mediabox.height) - 841.89) < 2, sheet.mediabox
    return pdf.pages


def check_card_cuts(page):
    page.emulate_media(media='print')
    try:
        geometry = page.locator('.word-card').evaluate_all('''cards => cards.map(card => {
            const tile = card.getBoundingClientRect();
            const paper = card.closest('article').getBoundingClientRect();
            const contents = [...card.children].map(el => el.getBoundingClientRect());
            return [tile.x - paper.x, tile.y - paper.y, tile.width, tile.height,
              getComputedStyle(card).borderTopStyle,
              tile.right <= paper.right && tile.bottom <= paper.bottom &&
                contents.every(box => box.left >= tile.left && box.right <= tile.right &&
                                      box.top >= tile.top && box.bottom <= tile.bottom)];
        })''')
        assert len(geometry) == 12
        for index, (x, y, width, height, border, fits) in enumerate(geometry):
            assert border == 'dashed' and fits, (index, geometry[index])
            assert all(abs(got * 25.4 / 96 - mm) < 0.1 for got, mm in zip(
                (x, y, width, height), (14 + index % 2 * 91, 24 + (index % 6 // 2) * 78, 91, 78))), geometry[index]
    finally:
        page.emulate_media(media='null')


def check_cards(page, base, baseline_base):
    requests = []
    page.on('request', lambda request: requests.append(request.url) if '/assets/word-' in request.url else None)
    page.goto(f'{base}/tools/english-flashcards/')
    input_box = page.locator('#dictation-input')
    generate = page.locator('#dictation-generate')
    print_button = page.locator('#dictation-print')
    art_option = page.locator('#dictation-word-art')
    preview = page.locator('[data-dictation-preview]')
    pack_entries = page.evaluate('''keys => [...new Set(window.EnglishWordPacks.packs.flatMap(p => p.entries)
        .filter(item => keys.includes(item.word)).map(item => JSON.stringify([item.word, item.zh])))].map(JSON.parse)''', list(WORDS))
    assert sorted(map(tuple, pack_entries)) == sorted(WORDS.items()), pack_entries
    expect(art_option).not_to_be_checked()
    material = '\n'.join(f'{word} | {zh}' for word, zh in WORDS.items())
    input_box.fill(material)
    generate.click()
    original = preview.inner_html()
    if baseline_base:
        page.goto(f'{baseline_base}/tools/english-flashcards/')
        input_box.fill(material)
        generate.click()
        assert preview.inner_html() == original
        page.goto(f'{base}/tools/english-flashcards/')
        input_box.fill(material)
        generate.click()
    assert len(requests) == 0, requests
    expect(preview.locator('.word-card')).to_have_count(12)
    expect(preview.locator('.word-card').first).to_have_js_property('outerHTML', '<div class="word-card"><strong>apple</strong><span>蘋果</span></div>')
    expect(preview.locator('.english-word-art')).to_have_count(0)
    plain_pdf = check_pdf(page, 2)
    plain_image_counts = [len(sheet.images) for sheet in plain_pdf]
    input_box.fill('')
    page.get_by_role('button', name='看圖認單字（12 字）').click()
    expect(art_option).to_be_checked()
    expect(print_button).to_be_enabled()
    images = preview.locator('.english-word-art')
    expect(images).to_have_count(12)
    assert images.evaluate_all(DECODING) == [[480, 480]] * 12
    assert images.evaluate_all('images => images.map(image => image.alt)') == list(WORDS.values())
    assert {url.rsplit('/', 1)[1] for url in requests} == {f'word-{word}.webp' for word in WORDS}
    check_mobile(page)
    check_card_cuts(page)
    assert [len(sheet.images) - base_count for sheet, base_count in zip(check_pdf(page, 2), plain_image_counts)] == [6, 6]
    art_option.uncheck()
    assert preview.inner_html() == original
    check_mobile(page)


def check_card_fallback(page, base):
    page.goto(f'{base}/tools/english-flashcards/')
    input_box = page.locator('#dictation-input')
    generate = page.locator('#dictation-generate')
    art_option = page.locator('#dictation-word-art')
    preview = page.locator('[data-dictation-preview]')
    images = preview.locator('.english-word-art')
    print_button = page.locator('#dictation-print')
    held = []
    page.route('**/assets/word-apple.webp', lambda route: held.append(route))
    input_box.fill('apple | 蘋果\ncat | 貓\nice cream | 冰淇淋')
    art_option.check()
    with page.expect_request('**/assets/word-apple.webp'):
        generate.click()
    expect(print_button).to_be_disabled()
    expect(preview.locator('.word-card').first).to_have_text(re.compile(r'apple\s*蘋果'))
    assert len(held) == 1
    held[0].fulfill(status=404, body='Not found')
    expect(print_button).to_be_enabled()
    expect(images).to_have_count(1)
    expect(preview.locator('.word-card').first.locator('img')).to_have_count(0)
    expect(preview.locator('.word-card').last.locator('img')).to_have_count(0)
    page.evaluate('''() => { window.print = () => { window.printedArt = [...document.querySelectorAll('.english-word-art')].map(image => image.naturalWidth); }; }''')
    print_button.click()
    assert page.evaluate('window.printedArt') == [480]
    page.unroute('**/assets/word-apple.webp')


def check_spelling(page, base):
    page.goto(f'{base}/tools/english-spelling/')
    page.get_by_role('button', name='看圖拼字範例（12 字）').click()
    print_button = page.locator('#dictation-print')
    child = page.locator('[data-sheet="child"]')
    parent = page.locator('[data-sheet="parent"]')
    expect(print_button).to_be_enabled()
    expect(child).to_have_count(2)
    expect(parent).to_have_count(0)
    assert child.locator('.english-word-art').evaluate_all(DECODING) == [[480, 480]] * 12
    assert child.locator('.english-word-art').evaluate_all('images => images.map(image => image.alt)') == ['題目圖片'] * 12
    assert child.locator('.picture-letter-grid').evaluate_all('grids => grids.map(grid => grid.children.length)') == list(map(len, WORDS))
    answer_pattern = re.compile(r'\b(?:' + '|'.join(WORDS) + r')\b|\.webp', re.I)
    assert not answer_pattern.search(' '.join(child.all_inner_texts()))
    assert not answer_pattern.search(' '.join(sheet.extract_text() for sheet in check_pdf(page, 2)))
    check_mobile(page)
    page.locator('#dictation-initial').check()
    expect(print_button).to_be_enabled()
    assert child.locator('.picture-letter-grid').all_text_contents() == [word[0] for word in WORDS]
    page.locator('[data-dictation-role="both"]').check()
    expect(print_button).to_be_enabled()
    assert parent.locator('.dictation-answer').all_inner_texts() == list(WORDS)
    sheets = check_pdf(page, 4)
    assert not answer_pattern.search(' '.join(sheet.extract_text() for sheet in sheets[:2]))
    assert set(answer_pattern.findall(' '.join(sheet.extract_text() for sheet in sheets[2:]))) == set(WORDS)


def check_spelling_fallback(page, base):
    page.route('**/assets/word-apple.webp', lambda route: route.fulfill(status=404, body='Not found'))
    page.goto(f'{base}/tools/english-spelling/')
    page.locator('#dictation-word-art').check()
    child = page.locator('[data-sheet="child"]')
    parent = page.locator('[data-sheet="parent"]')
    print_button = page.locator('#dictation-print')
    page.locator('#dictation-input').fill('apple | 蘋果\ncat | 貓\nice cream | 冰淇淋')
    page.locator('#dictation-generate').click()
    expect(print_button).to_be_enabled()
    page.locator('[data-dictation-role="both"]').check()
    expect(print_button).to_be_enabled()
    expect(child.locator('.picture-spelling-art img')).to_have_count(1)
    expect(child.locator('.dictation-number')).to_have_text('1.')
    expect(parent.locator('.dictation-number')).to_have_text('1.')
    expect(parent.locator('.dictation-answer')).to_have_text('cat')
    expect(page.get_by_text('已產生 1 題，略過 2 個沒有可用圖片的單字。')).to_be_visible()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('hub', type=Path)
    parser.add_argument('channel')
    parser.add_argument('--baseline', type=Path)
    args = parser.parse_args()
    check_manifest(args.hub)
    with serve(args.hub) as base, serve(args.baseline or args.hub) as baseline_base, sync_playwright() as playwright:
        launch_args = {} if args.channel == 'chromium' else {'channel': args.channel}
        browser = playwright.chromium.launch(**launch_args)
        errors = []
        for check, parameters in (
            (check_cards, (base, baseline_base if args.baseline else None)),
            (check_card_fallback, (base,)),
            (check_spelling, (base,)),
            (check_spelling_fallback, (base,)),
        ):
            page = browser.new_page(viewport={'width': 390, 'height': 900}, service_workers='block')
            page.route(re.compile(r'^https?://(?!127\.0\.0\.1[:/])'), lambda route: route.abort())
            page.on('pageerror', lambda error: errors.append(str(error)))
            check(page, *parameters)
            page.close()
        assert not errors, errors
        browser.close()
    print('English word art checks passed')


if __name__ == '__main__':
    main()
