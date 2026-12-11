"""Build a deterministic public site or the exact deployed legacy site."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import sys
from xml.etree.ElementTree import Element, SubElement, indent, tostring

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / 'edu-hub/site'
CHINESE = ROOT / 'edu-hub/chinese-runtime'
sys.path.insert(0, str(SITE))
import pages

ORIGIN = 'https://wordtreegarden.com'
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

def build_hub():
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
    for name in sorted(pages.STATIC_CHINESE_FILES - {'cloudStorage.mjs', 'googleAuth.mjs'}):
        raw = checked(CHINESE / name, pins['chinese-runtime/' + name])
        if name == 'index.html':
            raw = pages.render_worksheet(raw, vendor, static=True)
        if name.endswith(('.mjs', '.js', '.html')):
            raw = module_names(raw)
        dest = name[:-4] + '.js' if name.endswith('.mjs') else name
        files['zh-worksheet/' + dest] = raw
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
    brochure = brochure.replace('    <link rel="icon"', f'    <meta property="og:image" content="{ORIGIN}/assets/share.png">\n    <link rel="icon"', 1)
    brochure = brochure.replace('href="assets/', 'href="/assets/').replace('src="assets/', 'src="/assets/')
    brochure = brochure.replace('href="styles.css"', 'href="/styles.css"')
    brochure = brochure.replace('class="brand" href="#"', 'class="brand" href="/"')
    brochure = brochure.replace('開啟網頁練習 <span aria-hidden="true">↗</span></a>', '開啟網頁練習 <span aria-hidden="true">↗</span></a>\n            <a class="button" href="https://apps.apple.com/tw/app/id6797821317">下載 iOS App</a>', 1)
    files['app/index.html'] = brochure.encode('utf-8')
    xml = Element('urlset', xmlns='http://www.sitemaps.org/schemas/sitemap/0.9')
    for route in (*public, 'app'):
        SubElement(SubElement(xml, 'url'), 'loc').text = ORIGIN + pages.route_url(route)
    indent(xml)
    files['sitemap.xml'] = tostring(xml, encoding='utf-8', xml_declaration=True) + b'\n'
    files['robots.txt'] = f'User-agent: *\nDisallow:\nSitemap: {ORIGIN}/sitemap.xml\n'.encode()
    files['.nojekyll'] = old['.nojekyll']
    files['404.html'] = ('<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="robots" content="noindex">'
                         '<title>找不到頁面</title><h1>找不到頁面</h1><a href="/">回首頁</a></html>\n').encode('utf-8')
    return files

def build(target, mode):
    files = legacy_files() if mode == 'legacy' else build_hub()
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
    args = parser.parse_args()
    try:
        files = build(args.out.resolve(), args.mode)
    except (OSError, ValueError) as error:
        parser.error(str(error))
    print(f'{args.mode}: {len(files)} files written to {args.out}')
