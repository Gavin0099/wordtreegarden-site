"""Verify key public artifact boundaries after both site builds."""
import json
from pathlib import Path
import re
import sys
import xml.etree.ElementTree as ET

hub = Path(sys.argv[1])
legacy = Path(sys.argv[2]) if len(sys.argv) > 2 else None
assert (hub / 'index.html').is_file()
assert (hub / 'common-words.js').is_file()
assert (hub / 'homophone-phrases.js').is_file()
for name in ('math-upper.js', 'math-upper-questions.js', 'math-upper-five.js', 'math-upper-six.js',
             'math-upper-r5.js', 'math-upper-r6.js', 'math-upper-kit.js', 'math-upper-figures.js'):
    assert (hub / name).is_file(), name
worker = (hub / 'sw.js').read_text(encoding='utf-8')
precache = json.loads(re.search(r'const PUBLIC = (\[.*?\]);', worker).group(1))
assert '/lesson-catalog.js' not in precache
assert '/common-words.js' in precache
allowed = json.loads(re.search(r'const allowed = new Set\((\[.*?\])\);', worker).group(1))
assert '/lesson-catalog.js' not in allowed
for name in ('context-exam-ui.js', 'context-exam-contract.js', 'context-exam-layout.js', 'context-exam-samples.js', 'context-exam.css'):
    assert '/' + name in precache and '/' + name in allowed
assert (hub / 'workbench/index.html').read_text(encoding='utf-8').find('noindex') >= 0
assert (hub / 'zh-worksheet/curriculum_data.js').read_bytes() == b'window.CURRICULUM_DATA = {};\n'
# The local OCR runtime is the only intentionally packaged ES-module binary runtime.
allowed_mjs = {hub / 'photo/photo-ocr-assets/ort.wasm.min.mjs',
               hub / 'photo/photo-ocr-assets/ort-wasm-simd-threaded.mjs'}
assert set(hub.rglob('*.mjs')) <= allowed_mjs
for name in ('cloudConfig', 'backupData', 'offlineFamilySync', 'indexedDbQueueStorage', 'offlineQueue'):
    assert not list(hub.rglob(name + '.*'))
for forbidden_source in ('moe-108-basic-1200-pool.json', 'EN-TW01-english-curriculum-rights.md', 'en-tw02-basic-300-spec.json'):
    assert not list(hub.rglob(forbidden_source)), f'Forbidden source artifact leaked into hub: {forbidden_source}'
    if legacy is not None:
        assert not list(legacy.rglob(forbidden_source)), f'Forbidden source artifact leaked into legacy: {forbidden_source}'
# These assets are usable only in the local candidate/review build.
candidate_name = re.compile(r'^(?:character-(?:bank|exam|paper)|math-g56)(?:[.-]|$)')
for destination in (hub, legacy):
    if destination is None:
        continue
    for path in destination.rglob('*'):
        relative = path.relative_to(destination)
        assert 'candidates' not in relative.parts and not candidate_name.match(path.name), f'Candidate leaked: {relative}'
    for route in ('tools/chinese-characters', 'tools/math-grade-5-6'):
        assert not (destination / route).exists(), f'Candidate route leaked: {route}'
if legacy is not None:
    for name in ('apple.svg', 'sprout.svg', 'tree.svg', 'favicon.png'):
        assert (hub / 'assets' / name).read_bytes() == (legacy / 'assets' / name).read_bytes()
app = (hub / 'app/index.html').read_text(encoding='utf-8')
home = (hub / 'index.html').read_text(encoding='utf-8')
for link in ('/privacy/', '/account/#support'):
    assert f'href="{link}"' in home
assert 'https://wordtreegarden.com/app/' in app
assert 'https://apps.apple.com/tw/app/id6797821317' in app
for name in ('privacy', 'support'):
    link = f'https://gavin0099.github.io/english-vocab-trainer/{name}.html'
    assert f'href="{link}"' in app
assert (hub / 'assets/share.png').is_file()
urls = [x.text for x in ET.parse(hub / 'sitemap.xml').getroot().iter('{http://www.sitemaps.org/schemas/sitemap/0.9}loc')]
assert 'https://wordtreegarden.com/app/' in urls
assert 'https://wordtreegarden.com/workbench/' not in urls
assert len(urls) == len(set(urls))
print('Artifact boundary checks passed')

# Every relative or root-local JavaScript module import in the public tree resolves.
for script in hub.rglob('*.js'):
    if 'vendor' in script.parts:
        continue
    text = script.read_text(encoding='utf-8')
    for ref in re.findall(r"(?:from\s*|import\s*\()\s*['\"]([^'\"]+)['\"]", text):
        ref = ref.partition('?')[0]
        if not ref.startswith(('.', '/')):
            continue
        target = hub / ref.lstrip('/') if ref.startswith('/') else script.parent / ref
        assert target.is_file(), (script, ref)
print('JavaScript module references resolve')


# Validate the exact packaged routes and compare all licensed records before upload.
worksheet = hub / 'zh-worksheet'
html = (worksheet / 'index.html').read_text(encoding='utf-8')
assert 'learning.html' not in html, 'Broken worksheet learning.html link'
assert (hub / 'tools/chinese-curriculum/index.html').is_file()
scripts = re.findall(r'<script defer src="([^"]+)"></script>', html)
for ref in scripts:
    path = ref.partition('?')[0]
    target = hub / path.lstrip('/') if path.startswith('/') else worksheet / path
    assert target.is_file(), ref
assert 'stroke-data/verified-tw.js' not in scripts
assert 'stroke-data/catalog-loader.js' in scripts and 'script.js?mode=public-manual' in scripts
assert 'recommendationEngine.js' not in scripts
index_script, = [ref for ref in scripts if ref.startswith('stroke-data/catalog-index-')]
source = (worksheet / 'stroke-data/verified-tw.js').read_text(encoding='utf-8')
original = json.loads(source.split('window.VERIFIED_TW_STROKES = ', 1)[1].strip()[:-1])
metadata = (worksheet / index_script).read_text(encoding='utf-8')
index = json.loads(metadata.split('window.WORKSHEET_STROKE_INDEX = ', 1)[1].strip()[:-1])
assert index['counts'] == {char: glyph['strokeCount'] for char, glyph in original['characters'].items()}
combined = {}
for group, paths in index['groups'].items():
    group_chars = set()
    for part_number, (name, count) in enumerate(paths):
        part = json.loads((worksheet / name).read_bytes())['characters']
        assert len(part) == count and not combined.keys() & part.keys(), name
        assert all(index['locations'].get(char) == [group, part_number] for char in part), name
        combined.update(part)
        group_chars.update(part)
    if group in ('starter', 'common'):
        assert group_chars == set(index[group]), (group, 'Index differs from its assets')
for starter_asset, _ in index['groups']['starter']:
    assert f'as="fetch" crossorigin="anonymous" href="{starter_asset}"' in html
assert set(index['locations']) == set(combined)
assert combined == original['characters'], 'Packaged shapes differ from the pinned source'
print(f'Stroke transport and {len(combined)} verified glyph records match')
