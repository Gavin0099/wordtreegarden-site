"""Build a deterministic public site or the exact deployed legacy site."""
import argparse
from collections import Counter
import hashlib
from html import escape
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import subprocess
import sys
from urllib.parse import urlsplit, urlunsplit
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
import verify_english_trial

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

ORGANIZATION_ID = ORIGIN + '/#organization'
ORGANIZATION = {'@type': 'Organization', '@id': ORGANIZATION_ID, 'name': '字樹花園', 'url': ORIGIN + '/',
                'logo': ORIGIN + '/assets/brand-512.png', 'email': 'hello@wordtreegarden.com'}
PAGE_TEMPLATES = {'resources': 'resources.html', 'privacy': 'privacy.html', 'credits': 'credits.html', 'exam': 'exam.html',
                  'reading': 'reading.html', 'reading-library': 'reading-library.html'}


def page_sources(route):
    """Files whose committed changes alter a public page's main content."""
    if route == 'app':
        return ['edu-hub/site/app.html']
    page = pages.PAGES[route]
    sources = ['edu-hub/site/' + PAGE_TEMPLATES.get(page.subject, 'index.html')]
    if page.subject in ('reading', 'reading-library'):
        sources += ['edu-hub/site/reading-lessons.js', 'edu-hub/site/reading-art.js']
    if not route or route.startswith(('tools/', 'reading')):
        sources.append('edu-hub/site/pages.py')
    return sources


def git_lastmod(paths):
    """Commit time of the newest change, or None when the history cannot say."""
    try:
        shallow = subprocess.run(['git', 'rev-parse', '--is-shallow-repository'], cwd=ROOT,
                                 capture_output=True, text=True, check=True).stdout.strip()
        if shallow != 'false':
            return None
        stamp = subprocess.run(['git', 'log', '-1', '--format=%cI', '--', *paths], cwd=ROOT,
                               capture_output=True, text=True, check=True).stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        return None
    return stamp or None


def structured_data(item, route, page):
    """Schema.org data for one public page; WebSite and Organization only on the home page."""
    base = {'@context': 'https://schema.org', 'name': item['title'], 'description': item['summary'], 'url': item['url'],
            'inLanguage': 'zh-Hant-TW'}
    if item['id'] == 'home':
        return [{'@context': 'https://schema.org', '@type': 'WebSite', 'name': '字樹花園',
                 'alternateName': ['Word Tree Garden', 'wordtreegarden.com'], 'url': ORIGIN + '/',
                 'inLanguage': 'zh-Hant-TW', 'publisher': {'@id': ORGANIZATION_ID}},
                {'@context': 'https://schema.org', **ORGANIZATION}]
    if item['category'] == 'tool':
        return [{**base, '@type': 'WebApplication', 'applicationCategory': 'EducationalApplication', 'operatingSystem': 'Any',
                 'isAccessibleForFree': True, 'offers': {'@type': 'Offer', 'price': '0', 'priceCurrency': 'TWD'}}]
    if item['category'] == 'article':
        slug = route.removeprefix('reading/') if route.startswith('reading/') else 'bookshelf'
        lesson = pages.READING_LESSONS.get(slug, {'gradeBand': 'low'})
        art = pages.READING_ART.get(slug)
        article = {**base, '@type': 'Article', 'headline': page.heading,
                   'author': {'@type': 'Organization', '@id': ORGANIZATION_ID, 'name': '字樹花園', 'url': ORIGIN + '/'},
                   'publisher': {'@type': 'Organization', '@id': ORGANIZATION_ID, 'name': '字樹花園', 'url': ORIGIN + '/',
                                 'logo': {'@type': 'ImageObject', 'url': ORIGIN + '/assets/brand-512.png'}},
                   'isAccessibleForFree': True,
                   'educationalLevel': '國小' + pages.READING_BANDS[lesson.get('gradeBand', 'low')],
                   'genre': '閱讀理解'}
        if art:
            article['image'] = ORIGIN + art['src']
        return [article]
    kind = 'CollectionPage' if route in ('resources', 'reading/library') else 'WebPage'
    return [{**base, '@type': kind, 'isPartOf': {'@type': 'WebSite', 'name': '字樹花園', 'url': ORIGIN + '/'},
             'publisher': {'@id': ORGANIZATION_ID}}]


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


def build_hub(photo_assets=None, english_trial_dir=None, english_app_url=None,
              english_trial_presentation='linked'):
    pins = json.loads((ROOT / 'edu-hub/r10-source.json').read_text(encoding='utf-8'))['files']
    vendor = json.loads(checked(SITE / 'vendor/sources.json', pins['site/vendor/sources.json']))
    files = {}
    for name in ('context-exam-contract.js', 'context-exam-samples.js', 'context-exam-lesson-stories.js', 'context-exam-layout.js', 'context-exam-ui.js', 'context-exam.css'):
        files[name] = (SITE / name).read_bytes().replace(b'\r\n', b'\n')
    public = pages.PUBLIC_ROUTES
    for route in (*public, *pages.PRIVATE_PAGES):
        files[(Path(route) / 'index.html').as_posix()] = pages.render_page(SITE, route, ORIGIN, static=True).encode('utf-8')
    for name in sorted(pages.SITE_FILES | {'private-surface.js'}):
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
    brochure = (SITE / 'app.html').read_text(encoding='utf-8')
    brochure = brochure.replace('<!-- shared header -->', pages.shell_header('app'), 1)
    app_footer = pages.SHELL_FOOTER.replace('<a href="/app/">', '<a href="/app/" aria-current="page">', 1)
    brochure = brochure.replace('<!-- shared footer -->', app_footer, 1)
    if english_trial_dir is None or english_trial_presentation != 'linked':
        brochure = brochure.replace('<!-- english-trial-app -->', '', 1)
    files['app/index.html'] = brochure.encode('utf-8')
    # Only deliberately selected public page metadata is exported.
    catalog = []
    for route in (*public, 'app'):
        page = pages.PAGES[route] if route != 'app' else pages.Page('app', '字樹花園 App', '英文單字與拼字練習。')
        category = 'article' if page.subject == 'reading' else 'tool' if route.startswith('tools/') else 'website'
        path = pages.route_url(route)
        catalog.append({'id': route or 'home', 'title': page.title, 'url': ORIGIN + path,
                        'path': path, 'category': category, 'summary': page.description,
                        'audience': '國小學生與家長', 'free': True, 'loginRequired': False})
    files['resources.json'] = (json.dumps(catalog, ensure_ascii=False, indent=2) + '\n').encode('utf-8')
    files['llms.txt'] = ('# 字樹花園\n\n> 免費國小國語、數學、英文與閱讀公開工具及文章。\n\n' +
                         ''.join(f"- [{item['title']}]({item['url']}): {item['summary']}\n" for item in catalog)).encode('utf-8')
    for item in catalog:
        name = (Path(item['path'].strip('/')) / 'index.html').as_posix()
        html = files[name].decode('utf-8')
        # Give the App page the same metadata contract.
        if item['id'] == 'app':
            html = re.sub(r'<meta property="og:[^"]+"[^>]*>\s*', '', html)
            meta = pages.page_metadata(pages.Page('app', '字樹花園 App', '英文單字與拼字練習。'), 'app', ORIGIN, False)
            meta = meta.replace('brand-share.png', 'app-share.png')
            meta = re.sub(r'<title>.*?</title>\s*', '', meta)
            meta = re.sub(r'<meta name="(?:description|robots)"[^>]*>\s*', '', meta)
            meta = re.sub(r'<link rel="canonical"[^>]*>\s*', '', meta)
            html = html.replace('</head>', meta + '</head>', 1)
        route = '' if item['id'] == 'home' else item['id']
        page = pages.PAGES.get(route)
        for structured in structured_data(item, route, page):
            data = json.dumps(structured, ensure_ascii=False).replace('<', '\\u003c')
            html = html.replace('</head>', '<script type="application/ld+json">' + data + '</script>\n</head>', 1)
        if page and (page.subject in pages.GUIDE_TOPICS or page.subject == 'reading-library'):
            entries = pages.LIBRARY_FAQ if page.subject == 'reading-library' else pages.tool_faq(page.subject)
            faq = {'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [
                {'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}}
                for q, a in entries]}
            html = html.replace('</head>', '<script type="application/ld+json">' + json.dumps(faq, ensure_ascii=False).replace('<', '\\u003c') + '</script>\n</head>', 1)
        if item['category'] in ('article', 'tool'):
            html = html.replace('</head>', '<script defer src="/share.js"></script>\n</head>', 1)
        html = html.replace('</head>', '<script defer src="/pwa-install.js"></script>\n</head>', 1)
        # GROW-E01 D1: network-free event dispatcher, public catalog pages only.
        html = html.replace('</head>', '<script defer src="/measure.js"></script>\n</head>', 1)
        # LAUNCH-L02 D4: GA4 adapter; inert until the Owner's measurement ID is set in ga4.js.
        html = html.replace('</head>', '<script defer src="/ga4.js"></script>\n</head>', 1)
        files[name] = html.encode('utf-8')
    files['pwa-install.js'] = (SITE / 'pwa-install.js').read_bytes()
    files['measure.js'] = (SITE / 'measure.js').read_bytes().replace(b'\r\n', b'\n')
    files['ga4.js'] = (SITE / 'ga4.js').read_bytes().replace(b'\r\n', b'\n')
    files['analytics-choice.js'] = (SITE / 'analytics-choice.js').read_bytes().replace(b'\r\n', b'\n')
    files['share.js'] = (SITE / 'share.js').read_bytes()
    xml = Element('urlset', xmlns='http://www.sitemaps.org/schemas/sitemap/0.9')
    for item in catalog:
        entry = SubElement(xml, 'url')
        SubElement(entry, 'loc').text = item['url']
        lastmod = git_lastmod(page_sources('' if item['id'] == 'home' else item['id']))
        if lastmod:
            SubElement(entry, 'lastmod').text = lastmod
    indent(xml)
    files['sitemap.xml'] = tostring(xml, encoding='utf-8', xml_declaration=True) + b'\n'
    files['robots.txt'] = f'User-agent: *\nDisallow:\nSitemap: {ORIGIN}/sitemap.xml\n'.encode()
    files['.nojekyll'] = old['.nojekyll']
    files.update(print_redirects())
    files['404.html'] = (
        '<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">'
        '<title>找不到頁面｜字樹花園</title><link rel="stylesheet" href="/unified.css"></head>'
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
    if english_trial_dir is not None:
        add_english_trial(files, english_trial_dir, english_app_url,
                          link_from_site=english_trial_presentation == 'linked')
    elif english_trial_presentation == 'paused':
        files[verify_english_trial.TRIAL_PATH] = verify_english_trial.PAUSED_PAGE.read_bytes()
    public_paths = [pages.route_url(route) for route in public] + ['/app/']
    context_assets = {'context-exam-ui.js', 'context-exam-contract.js', 'context-exam-layout.js', 'context-exam-samples.js', 'context-exam-lesson-stories.js', 'context-exam.css'}
    assets = ['/' + name for name in files if (name in context_assets or name in pages.SITE_FILES or name in ('private-surface.js', 'pwa-install.js', 'share.js', 'measure.js', 'ga4.js', 'analytics-choice.js', 'styles.css', 'photo-source.js', 'photo-capability.js') or name.startswith(('zh-worksheet/', 'vendor/'))) and name not in ('zh-worksheet/stroke-data/verified-tw.js', 'lesson-catalog.js')]
    allowed = sorted(set(public_paths + assets))
    core = {'unified.css', 'site.css', 'site.js', 'pwa-install.js', 'share.js', 'measure.js', 'ga4.js', 'assets/brand.webmanifest',
            'chinese.css', 'chinese.js', 'dictation.css', 'dictation.js', 'english-word-packs.js', 'english-sentence-packs.js',
            'print-system.css', 'worksheet-print.css', 'lesson-import.js', 'lesson-transfer.js', 'private-surface.js',
            'lesson-receiver.js', 'lesson-session.js', 'lesson-workbook.js',
            'lesson-picker.css', 'lesson-picker.js', 'curriculum.css', 'curriculum.js'}
    core.update(context_assets)
    core.update(pages.STORY_EXAM_ART_FILES)
    core.update(name for name in pages.SITE_FILES if name.endswith(('.js', '.css')) and name in files)
    core.update(name for name in files if name.startswith('zh-worksheet/') and
                ((name.endswith(('.html', '.css', '.js')) and not name.endswith('verified-tw.js')) or
                 name.startswith('zh-worksheet/stroke-data/catalog-starter-')))
    core.update(name for name in files if name.startswith('vendor/') and name.endswith(('.js', '.css')))
    core.discard('lesson-catalog.js')
    # Exam stories are cached after first use. Reading data stays precached so an
    # installed app can open reading offline before it was ever visited.
    on_demand_data = {'context-exam-lesson-stories.js'}
    core.difference_update(on_demand_data)
    precache = sorted(set(public_paths + ['/' + name for name in core if name in files]))
    revision_paths = sorted(set(precache) | {'/' + name for name in on_demand_data})
    revision = hashlib.sha256(b''.join(files[(path.strip('/') + '/index.html') if path.endswith('/') and path != '/' else ('index.html' if path == '/' else path[1:])] for path in revision_paths)).hexdigest()[:16]
    worker = (SITE / 'sw.js').read_text(encoding='utf-8').replace('__PRECACHE__', json.dumps(precache)).replace('__ALLOWED__', json.dumps(allowed)).replace('__REVISION__', revision)
    files['sw.js'] = worker.encode('utf-8')
    return files


# GROW-E01 D3: short paths printed as per-tool QR codes. Each page sends the
# visitor to the clean tool URL with fixed UTM values (edu-hub/utm-links.json).
# GitHub Pages cannot issue HTTP 301s, so these are static meta-refresh pages:
# noindex, no scripts, and never listed in sitemap.xml, llms.txt or resources.json.
PRINT_REDIRECTS = {
    'w': ('/tools/chinese-worksheet/', 'zh_worksheet', True),
    'e': ('/tools/chinese-exam/', 'zh_exam', True),
    'd': ('/tools/english-dictation/', 'en_dictation', False),
    's': ('/tools/english-spelling/', 'en_spelling', False),
    'c': ('/tools/english-flashcards/', 'en_cards', False),
    'r': ('/reading/library/', 'reading', False),
}


def print_redirect_url(code):
    path, content, external = PRINT_REDIRECTS[code]
    query = ('openExternalBrowser=1&' if external else '') + (
        'utm_source=print&utm_medium=qr&utm_campaign=worksheet_footer&utm_content=' + content)
    return path + '?' + query


def print_redirects():
    files = {}
    for code in PRINT_REDIRECTS:
        target = escape(print_redirect_url(code), quote=True)
        files[f'q/{code}/index.html'] = (
            '<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width,initial-scale=1">'
            '<meta name="robots" content="noindex, nofollow, noarchive">'
            '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">'
            '<meta name="referrer" content="no-referrer">'
            f'<meta http-equiv="refresh" content="0; url={target}">'
            '<title>字樹花園</title></head><body style="font-family:system-ui,sans-serif;padding:2rem">'
            f'<p>正在前往字樹花園…</p><p><a href="{target}">如果沒有自動前往，請點這裡。</a></p>'
            '</body></html>\n'
        ).encode('utf-8')
    return files


def add_english_trial(files, directory, app_url, *, link_from_site=True):
    """Package the independently built trial and optionally link from the site."""
    url = urlsplit(app_url)
    if (url.scheme != 'https' or not url.hostname or url.username or url.password
            or url.query or url.fragment
            or any(char in app_url for char in ('`', '\\', '${'))
            or any(ord(char) < 32 for char in app_url)):
        raise ValueError('English app URL must be HTTPS without credentials, query, or fragment')
    try:
        port = url.port
    except ValueError as error:
        raise ValueError('English app URL has an invalid port') from error
    hostname = url.hostname.encode('idna').decode('ascii').lower()
    if ':' in hostname:
        hostname = f'[{hostname}]'
    authority = hostname + (f':{port}' if port and port != 443 else '')
    app_url = urlunsplit(('https', authority, url.path or '/', url.query, url.fragment))
    if not directory.is_dir() or directory.is_symlink():
        raise ValueError('English trial directory must be a regular directory')
    paths = sorted(directory.rglob('*'))
    if any(path.is_symlink() for path in paths):
        raise ValueError('English trial output may not contain symlinks')
    trial_files = {path.relative_to(directory).as_posix(): path.read_bytes()
                   for path in paths if path.is_file()}
    if 'try-one.html' not in trial_files:
        raise ValueError('English trial output is missing try-one.html')
    if any(name != 'try-one.html' and not (
        re.fullmatch(r'assets/[A-Za-z0-9_-]+\.(?:js|css|m4a)', name)
    ) for name in trial_files):
        raise ValueError('Unexpected English trial output path')

    class Assets(HTMLParser):
        def __init__(self):
            super().__init__()
            self.references = []
            self.app_destinations = []

        def handle_starttag(self, tag, attrs):
            attrs = dict(attrs)
            if tag == 'script' and attrs.get('src'):
                self.references.append(attrs['src'])
            if tag == 'link' and attrs.get('rel') == 'stylesheet':
                self.references.append(attrs.get('href', ''))
            if tag == 'meta' and attrs.get('name') == 'wordtreegarden-english-app':
                self.app_destinations.append(attrs.get('content'))

    html = trial_files['try-one.html'].decode('utf-8')
    assets = Assets()
    assets.feed(html)
    if not assets.references or any(not ref.startswith('./assets/') or ref[2:] not in trial_files
                                    for ref in assets.references):
        raise ValueError('English trial HTML contains missing or non-local assets')
    if assets.app_destinations != [app_url]:
        raise ValueError('English trial and site learning destinations must match')
    if not any(name.endswith('.m4a') for name in trial_files):
        raise ValueError('English trial output is missing its audio')

    if link_from_site:
        trial_href = '/' + verify_english_trial.TRIAL_PATH
        app_href = escape(app_url, quote=True)
        replacements = {
            'site.js': ('<!-- english-trial-home -->',
                        f'<a class="garden-secondary" href="{trial_href}">英文免登入試一題 <span aria-hidden="true">→</span></a>'
                        f'<a class="garden-secondary" href="{app_href}">繼續英文學習 <span aria-hidden="true">→</span></a>'),
            'resources/index.html': ('<!-- english-trial-resources -->',
                        f'<a href="{trial_href}"><strong>英文線上試一題</strong><small>免登入，聽一聽再作答</small></a>'
                        f'<a href="{app_href}"><strong>繼續英文學習</strong><small>回到這個瀏覽器的學習進度</small></a>'),
            'app/index.html': ('<!-- english-trial-app -->',
                        f'<a class="button" href="{trial_href}">免登入試一題 <span aria-hidden="true">→</span></a>'
                        f'<a class="button" href="{app_href}">繼續英文學習 <span aria-hidden="true">→</span></a>'),
        }
        for name, (marker, markup) in replacements.items():
            page = files[name].decode('utf-8')
            if page.count(marker) != 1:
                raise ValueError(f'English trial entry point changed: {name}')
            files[name] = page.replace(marker, markup, 1).encode('utf-8')
        script = files['site.js'].decode('utf-8')
        marker = '<!-- english-trial-tool -->'
        if script.count(marker) != 1:
            raise ValueError('English trial tool entry changed')
        script = script.replace(marker, f'<p><a href="{trial_href}">英文免登入試一題 →</a></p>', 1)
        files['site.js'] = script.encode('utf-8')
        homepage = files['index.html'].decode('utf-8')
        marker = '<nav id="tools"'
        if homepage.count(marker) != 1:
            raise ValueError('English trial homepage fallback changed')
        homepage = homepage.replace(marker, f'<p><a href="{trial_href}">免登入試一題</a> · '
                                           f'<a href="{app_href}">繼續英文學習</a></p>' + marker, 1)
        files['index.html'] = homepage.encode('utf-8')
    for name, raw in trial_files.items():
        files['english-trial/' + name] = raw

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

def build(target, mode, photo_assets=None, english_trial_dir=None,
          english_app_url='https://gavin0099.github.io/english-vocab-trainer/',
          english_trial_presentation='linked'):
    if mode == 'legacy' and (photo_assets is not None or english_trial_dir is not None
                             or english_trial_presentation != 'linked'):
        raise ValueError('Photo assets and English trial require hub mode')
    if english_trial_presentation == 'direct' and english_trial_dir is None:
        raise ValueError('Direct English trial requires its build directory')
    if english_trial_presentation == 'paused' and english_trial_dir is not None:
        raise ValueError('Paused English trial cannot include active trial files')
    files = legacy_files() if mode == 'legacy' else build_hub(
        photo_assets, english_trial_dir, english_app_url, english_trial_presentation
    )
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
    parser.add_argument('--english-trial-dir', type=Path, help='Include the portable English trial build')
    parser.add_argument('--english-trial-presentation', choices=('linked', 'direct', 'paused'),
                        default='linked', help='Publish site links, direct trial, or a paused notice')
    parser.add_argument('--english-trial-pin', action='store_true', help='Require the reviewed English trial output and destination')
    parser.add_argument('--english-app-url', default='https://gavin0099.github.io/english-vocab-trainer/',
                        help='HTTPS English learning URL for returning visitors')
    args = parser.parse_args()
    try:
        if args.english_trial_pin:
            pin = verify_english_trial.load_pin()
            if args.english_trial_dir is None or args.english_app_url != pin['app_url']:
                raise ValueError('Pinned English trial directory and matching app URL are required')
            verify_english_trial.verify_output(args.english_trial_dir, pin)
        files = build(args.out.resolve(), args.mode, args.photo_assets, args.english_trial_dir,
                      args.english_app_url, args.english_trial_presentation)
    except (OSError, ValueError) as error:
        parser.error(str(error))
    print(f'{args.mode}: {len(files)} files written to {args.out}')
