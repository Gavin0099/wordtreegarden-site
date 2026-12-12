"""Build a deterministic public site or the exact deployed legacy site."""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
import re
import sys
from xml.etree.ElementTree import Element, SubElement, indent, tostring

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / 'edu-hub/site'
CHINESE = ROOT / 'edu-hub/chinese-runtime'
PHOTO = ROOT / 'edu-hub/photo'
TEACHER = ROOT / 'edu-hub/teacher'
TEACHER_FILES = set('guestGuard.js vocabulary.html vocabulary.mjs vocabulary.css vocabularyData.mjs vocabularyShare.mjs exam.html exam.mjs exam.css examData.mjs review.html review.mjs reviewData.mjs reviewSync.mjs learning.css task-layout.css tokens.css bookCurriculum.mjs characterLookup.mjs learningData.mjs localStorage.mjs cloudStorage.mjs guestConfig.mjs photoImport.mjs'.split())
sys.path.insert(0, str(SITE))
import pages
import embedded_worksheet

ORIGIN = 'https://wordtreegarden.com'
STROKE_SOURCE = 'stroke-data/verified-tw.js'
STROKE_LOADER = 'stroke-data/catalog-loader.js'
STROKE_PACK_BYTES = 640 * 1024
LEGACY = {
    '.nojekyll': '8b137891791fe96927ad78e64b0aad7bded08bdc',
    'index.html': '48d4f77241fe29e09a862e5e462b0b20df0c1080',
    'styles.css': '6fc1b54055f8638dd55e88b83951e92d8c9ab330',
    'assets/apple.svg': 'fda58571086c8eb073ae0cc703b902c2386200c8',
    'assets/favicon.png': 'f29212b6b663cca88d21fea1182a88d58669c342',
    'assets/sprout.svg': 'a0c97e503633c2488ca178ade288e9a120bd7681',
    'assets/tree.svg': 'a55c83fa31aa3fcfa4fb7dbd1bc66a6f6d36f36f',
}
STUBS = {
    "worksheetHome.js": b"// Public worksheets open in manual mode.\nexport function openWorksheetHome() { return true; }\n",
    'cloudStorage.js': b"// Local-only adapter.\nexport function openPageStorage() { return null; }\nexport function cloudPageUrl() { return '/tools/chinese-worksheet/'; }\n",
    'googleAuth.js': b"// No authentication.\nexport function syncPageUrl() { return '/tools/chinese-worksheet/'; }\n",
}

def checked(path, digest):
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != digest:
        data = data.replace(b'\r\n', b'\n')
        if hashlib.sha256(data).hexdigest() != digest:
            raise ValueError(f'Input differs from reviewed SHA-256: {path}')
    return data

def legacy_files():
    files = {}
    for name, expected in LEGACY.items():
        raw = (ROOT / 'site' / name).read_bytes()
        if name != 'assets/favicon.png':
            raw = raw.replace(b'\r\n', b'\n')
        actual = hashlib.sha1(b'blob ' + str(len(raw)).encode() + b'\0' + raw).hexdigest()
        if actual != expected:
            raise ValueError(f'Legacy file differs from deployed Git blob: {name}')
        files[name] = raw
    return files

def module_names(data):
    return re.sub(rb'((?:[./]|[\w-])+?)\.mjs(?=[\'"?])', rb'\1.js', data)

def compact_json(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':')).encode('utf-8')


def pack_group(glyphs, group, files, locations):
    header = b'{"license":"Arphic Public License","source":"verified-tw.js","characters":{'
    limit = STROKE_PACK_BYTES - len(header) - 2
    output = []
    batch = []
    batch_chars = []
    length = 0

    def flush():
        raw = header + b','.join(batch) + b'}}'
        name = 'stroke-data/catalog-' + group + '-' + hashlib.sha256(raw).hexdigest()[:16] + '.json'
        files[name] = raw
        output.append([name, len(batch)])
        locations.update({char: [group, len(output) - 1] for char in batch_chars})
        batch.clear()
        batch_chars.clear()

    for char, glyph in glyphs:
        entry = compact_json({char: glyph})[1:-1]
        if len(entry) > limit:
            raise ValueError(f'Stroke catalog entry exceeds the pack size: {char}')
        if batch and length + 1 + len(entry) > limit:
            flush()
            length = 0
        length += len(entry) + bool(batch)
        batch.append(entry)
        batch_chars.append(char)
    if batch:
        flush()
    return output


def package_strokes(raw):
    # The complete original is retained with its provenance and license.
    assignment = b'window.VERIFIED_TW_STROKES = '
    _, separator, payload = raw.partition(assignment)
    if not separator or not payload.rstrip().endswith(b';'):
        raise ValueError('Unexpected format for the pinned stroke catalog')
    catalog = json.loads(payload.rstrip()[:-1])
    glyphs = catalog['characters']
    catalog['characters'] = {}

    # Prioritize the house sample and common characters in our own low-grade stories.
    frequency = Counter(char for lesson in pages.READING_LESSONS.values()
                        for passage in lesson['passages'] for char in passage if char in glyphs)
    starter = set('山水日月木林雨') | {char for char, _ in frequency.most_common(240)}
    common = frequency.keys() - starter
    files = {}
    locations = {}
    groups = {
        'starter': pack_group(((c, v) for c, v in glyphs.items() if c in starter), 'starter', files, locations),
        'common': pack_group(((c, v) for c, v in glyphs.items() if c in common), 'common', files, locations),
        'reference': pack_group(((c, v) for c, v in glyphs.items() if c not in starter and c not in common), 'reference', files, locations),
    }
    index = {
        'counts': {char: value['strokeCount'] for char, value in glyphs.items()},
        'starter': ''.join(char for char in glyphs if char in starter),
        'common': ''.join(char for char in glyphs if char in common),
        'groups': groups,
        'locations': locations,
    }
    metadata = (assignment + compact_json(catalog) + b';\n'
                + b'window.WORKSHEET_STROKE_INDEX = ' + compact_json(index) + b';\n')
    index_file = 'stroke-data/catalog-index-' + hashlib.sha256(metadata).hexdigest()[:16] + '.js'
    files[index_file] = metadata
    return index_file, files, [name for name, _ in groups['starter']]


def use_stroke_packs(html, index_file, starter_files):
    source = f'<script src="{STROKE_SOURCE}"></script>'.encode()
    if html.count(source) != 1:
        raise ValueError('Pinned worksheet no longer matches the stroke catalog loader')
    scripts = '\n        '.join(f'<script src="{name}"></script>' for name in (index_file, STROKE_LOADER))
    html = html.replace(source, scripts.encode(), 1)
    preload = ''.join(f'<link rel="preload" as="fetch" crossorigin="anonymous" href="{name}">'
                      for name in starter_files).encode()
    html = html.replace(b'</head>', preload + b'</head>', 1)
    # Preserve execution order while allowing the browser to fetch dependencies together.
    return re.sub(rb'<script src="([^"]+)"></script>', rb'<script defer src="\1"></script>', html)


def build_hub(photo_assets=None):
    pins = json.loads((ROOT / 'edu-hub/r10-source.json').read_text(encoding='utf-8'))['files']
    vendor = json.loads(checked(SITE / 'vendor/sources.json', pins['site/vendor/sources.json']))
    files = {}
    public = pages.PUBLIC_ROUTES
    for route in (*public, *pages.PRIVATE_PAGES):
        files[(Path(route) / 'index.html').as_posix()] = pages.render_page(SITE, route, ORIGIN, static=True).encode('utf-8')
    for name in sorted(pages.SITE_FILES):
        raw = (SITE / name).read_bytes()
        if name.endswith(('.js', '.css')):
            raw = module_names(raw.replace(b'\r\n', b'\n'))
        files[name] = raw
    stroke_source = checked(CHINESE / STROKE_SOURCE, pins['chinese-runtime/' + STROKE_SOURCE])
    index_file, stroke_packs, starter_files = package_strokes(stroke_source)
    for name, pack in stroke_packs.items():
        files['zh-worksheet/' + name] = pack
    loader = (SITE / 'worksheet-catalog.js').read_bytes().replace(b'\r\n', b'\n')
    files['zh-worksheet/' + STROKE_LOADER] = loader
    for name in sorted(pages.STATIC_CHINESE_FILES - {'cloudStorage.mjs', 'googleAuth.mjs', 'worksheetHome.mjs', STROKE_SOURCE}):
        raw = checked(CHINESE / name, pins['chinese-runtime/' + name])
        if name == 'index.html':
            raw = use_stroke_packs(pages.render_worksheet(raw, vendor, static=True), index_file, starter_files)
        if name == 'script.js':
            raw = raw.replace(b'./worksheetHome.mjs', b'./worksheetHome.js?mode=public-manual', 1)
        if name.endswith(('.mjs', '.js', '.html')):
            raw = module_names(raw)
        dest = name[:-4] + '.js' if name.endswith('.mjs') else name
        files['zh-worksheet/' + dest] = raw
        if name == 'index.html':
            files['zh-worksheet/embedded.html'] = embedded_worksheet.project_html(raw)
        elif name == 'script.js':
            files['zh-worksheet/embedded-script.js'] = embedded_worksheet.project_script(raw)
    files['zh-worksheet/' + STROKE_SOURCE] = stroke_source
    for name, raw in STUBS.items():
        files['zh-worksheet/' + name] = raw
    files['zh-worksheet/curriculum_data.js'] = b'window.CURRICULUM_DATA = {};\n'
    for item in vendor:
        files['vendor/' + item['file']] = checked(SITE / 'vendor' / item['file'], item['sha256'])
    files['vendor/LICENSES.txt'] = checked(SITE / 'vendor/LICENSES.txt', pins['site/vendor/LICENSES.txt'])
    old = legacy_files()
    for name in ('styles.css', 'assets/apple.svg', 'assets/favicon.png', 'assets/sprout.svg', 'assets/tree.svg'):
        if name in files and files[name] != old[name]:
            raise ValueError(f'Legacy asset conflicts with hub: {name}')
        files[name] = old[name]
    brochure = old['index.html'].decode('utf-8')
    brochure = brochure.replace('https://wordtreegarden.com/"', 'https://wordtreegarden.com/app/"')
    brochure = brochure.replace('每天一小步，讓英文慢慢長大。">', '字樹花園 App｜每天一小步，讓英文慢慢長大。">', 1)
    brochure = brochure.replace('iOS App 的測試與使用資訊，請透過下方聯絡方式詢問。', '字樹花園 App 提供英文單字與拼字練習；字樹學習園地提供國語、英文與閱讀學習單。兩者資料分開，本站帳號不會同步 App 進度。')
    brochure = brochure.replace('    <link rel="icon"', f'    <meta property="og:image" content="{ORIGIN}/assets/app-share.png">\n    <link rel="icon"', 1)
    brochure = brochure.replace('href="assets/', 'href="/assets/').replace('src="assets/', 'src="/assets/')
    brochure = brochure.replace('href="styles.css"', 'href="/styles.css"')
    brochure = brochure.replace('class="brand" href="#"', 'class="brand" href="/"')
    brochure = brochure.replace('開啟網頁練習 <span aria-hidden="true">↗</span></a>', '開啟網頁練習 <span aria-hidden="true">↗</span></a>\n            <a class="button" href="https://apps.apple.com/tw/app/id6797821317">下載 iOS App</a>', 1)
    brochure = brochure.replace('</head>', '<link rel="stylesheet" href="/unified.css">\n</head>', 1)
    brochure = brochure.replace('<a class="skip-link" href="#main">跳到主要內容</a>', '', 1)
    brochure = brochure.replace('<header class="header wrap">', '<div class="header wrap">', 1).replace('</header>', '</div>', 1)
    brochure = brochure.replace('<body>', '<body>' + pages.shell_header('app'), 1)
    brochure = brochure.replace('</body>', pages.SHELL_FOOTER.replace(' id="contact"', '', 1) + '</body>', 1)
    files['app/index.html'] = brochure.encode('utf-8')
    xml = Element('urlset', xmlns='http://www.sitemaps.org/schemas/sitemap/0.9')
    for route in (*public, 'app'):
        SubElement(SubElement(xml, 'url'), 'loc').text = ORIGIN + pages.route_url(route)
    indent(xml)
    files['sitemap.xml'] = tostring(xml, encoding='utf-8', xml_declaration=True) + b'\n'
    files['robots.txt'] = f'User-agent: *\nDisallow:\nSitemap: {ORIGIN}/sitemap.xml\n'.encode()
    files['.nojekyll'] = old['.nojekyll']
    files['404.html'] = (
        '<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">'
        '<title>找不到頁面｜字樹學習園地</title><link rel="stylesheet" href="/unified.css"></head>'
        '<body class="parent-surface">' + pages.shell_header('404') +
        '<main class="resource-page" id="main"><h1>找不到這一頁</h1>'
        '<p>可以從學習資源選一項練習，或回練習桌接續已保留的教材。</p>'
        '<p><a href="/resources/">前往學習資源</a>　<a href="/">回首頁</a></p></main>' +
        pages.SHELL_FOOTER + '</body></html>\n'
    ).encode('utf-8')
    for name in sorted(TEACHER_FILES):
        raw = (TEACHER / name).read_bytes()
        output = name[:-4] + '.js' if name.endswith('.mjs') else name
        files['teacher/' + output] = module_names(raw)
    add_photo(files, photo_assets)
    return files

PHOTO_ASSETS = {
    'onnxruntime-license.txt': '2f07c72751aed99790b8a4869cf2311df85a860b22ded05fa22803587a48922c',
    'ort-wasm-simd-threaded.mjs': '30dd851d9c00622940500f71ddd2ff8820c5cb65270816080175b958705385a8',
    'ort-wasm-simd-threaded.wasm': '71aef04959c5c1b6de461b6538e2058e306610034a85aad2742d0c7fd4533fe4',
    'ort.wasm.min.mjs': '6ef726f355b791129f7ddf3f62e7877a16b9b777abe87004b8ab306e6b9cf265',
    'paddleocr-license.txt': '3840c5c0c61c294264d2dd77b8777be6ddd90121ef4e0e64abcd22edea581d6e',
    'ppocr-v5-characters.json': 'c9007c1e471102735d65ed5e6bf2c197f4c3b926f7005c61143ac9c37c25adce',
    'ppocr-v5-rec-mobile.onnx': '5825fc7ebf84ae7a412be049820b4d86d77620f204a041697b0494669b1742c5',
}

def add_photo(files, assets):
    files['photo-source.js'] = (SITE / 'photo-source.js').read_bytes()
    files['photo-capability.js'] = f'export const photoAvailable = {str(assets is not None).lower()};\n'.encode()
    if assets is None:
        return
    for name, digest in PHOTO_ASSETS.items():
        files['photo/photo-ocr-assets/' + name] = checked(assets / name, digest)
    files['photo/source-manifest.json'] = compact_json({'source_repository': 'chinese-writing-practice', 'source_commit': '8cfa9aec450e2a9290386214dda2f406b792a052', 'assets_sha256': PHOTO_ASSETS})
    for name in ('photoImport.mjs', 'photoOcrWorker.mjs', 'photoOcrText.mjs', 'photoOcrGeometry.mjs', 'photoOcrNumbers.mjs', 'vocabularyData.mjs'):
        files['photo/' + name[:-4] + '.js'] = module_names((PHOTO / name).read_bytes()).replace(b'ort.wasm.min.js', b'ort.wasm.min.mjs')
    files['photo/frame.js'] = (PHOTO / 'frame.js').read_bytes()
    for name in ('learning.css', 'vocabulary.css'):
        files['photo/' + name] = (PHOTO / name).read_bytes()
    panel = (PHOTO / 'panel.html').read_text(encoding='utf-8')
    csp = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; form-action 'none'; base-uri 'none'"
    files['photo/index.html'] = ('<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow,noarchive"><meta http-equiv="Content-Security-Policy" content="' + csp + '"><link rel="stylesheet" href="/photo/learning.css"><link rel="stylesheet" href="/photo/vocabulary.css"></head><body>' + panel + '<script type="module" src="/photo/frame.js"></script></body></html>').encode('utf-8')

def build(target, mode, photo_assets=None):
    if mode == 'legacy' and photo_assets is not None:
        raise ValueError('Photo assets require hub mode')
    files = legacy_files() if mode == 'legacy' else build_hub(photo_assets)
    target.mkdir(parents=True, exist_ok=False)
    for name, data in sorted(files.items()):
        path = target / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
    return files

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', required=True, type=Path)
    parser.add_argument('--mode', choices=('hub', 'legacy'), default='hub')
    parser.add_argument('--photo-assets', type=Path, help='Explicitly enable local candidate OCR assets')
    args = parser.parse_args()
    try:
        files = build(args.out.resolve(), args.mode, args.photo_assets)
    except (OSError, ValueError) as error:
        parser.error(str(error))
    print(f'{args.mode}: {len(files)} files written to {args.out}')
