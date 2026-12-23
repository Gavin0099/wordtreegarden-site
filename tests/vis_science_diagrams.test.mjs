import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const readingPages = {
  'moon-phase-calendar': 'diagram-moon-phases.svg',
  'rice-terrace-water': 'diagram-rice-terrace.svg',
  'urban-heat-island-trees': 'diagram-urban-heat-island.svg',
};
const diagrams = Object.values(readingPages);
// Phase names are labels the passage itself teaches. The figure stays hidden until every
// answer is correct, so only these exact labels may match an option inside the drawing.
const passageLabels = { 'moon-phase-calendar': ['新月', '上弦月', '下弦月'] };
const sourceDir = 'edu-hub/site/assets/diagrams';
const maxBytes = 15_000;

function python(args, input) {
  const result = spawnSync('python', ['-B', ...args], { encoding: 'utf8', input });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stderr || result.stdout);
  return result.stdout;
}

// Use stdlib parsers so XML syntax and the actual HTML attributes are checked in CI.
const parseSvg = String.raw`
import json, re, sys
import xml.etree.ElementTree as ET

raw = sys.stdin.buffer.read()
assert not re.search(rb'<\?|<!\s*(?:DOCTYPE|ENTITY)', raw, re.I), 'Unexpected XML declaration or processing instruction'
svg = ET.fromstring(raw)
ns = '{http://www.w3.org/2000/svg}'
assert svg.tag == ns + 'svg', 'SVG must have a namespaced root'
allowed = {'svg', 'title', 'desc', 'defs', 'marker', 'pattern', 'g', 'path', 'rect', 'circle', 'text'}
for el in svg.iter():
    assert el.tag.startswith(ns) and el.tag[len(ns):] in allowed, el.tag
    for name, value in el.attrib.items():
        local = name.split('}')[-1].lower()
        assert not local.startswith('on') and local not in {'href', 'style'}, name
        if 'url' in value.lower() and local not in {'id', 'aria-labelledby'}:
            assert re.fullmatch(r'url\(#[a-zA-Z0-9_-]+\)', value), value

print(json.dumps({'viewBox': svg.get('viewBox'), 'text': ''.join(svg.itertext())}))
`;

const parseReadingPage = `
import json, pathlib, sys
from html.parser import HTMLParser

class ReadingPage(HTMLParser):
    def __init__(self):
        super().__init__()
        self.cover = []
        self.images = []
        self.figure = None

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        if 'hero-art' in (attrs.get('class') or '').split():
            self.cover.append(attrs)
        if tag == 'figure':
            self.figure = attrs
        if tag == 'img' and (attrs.get('src') or '').startswith('/assets/diagrams/'):
            self.images.append({'attrs': attrs, 'figure': self.figure})

    def handle_endtag(self, tag):
        if tag == 'figure':
            self.figure = None

pages = {}
for path in sys.argv[1:]:
    page = ReadingPage()
    page.feed(pathlib.Path(path).read_text(encoding='utf8'))
    pages[path] = {'cover': page.cover, 'images': page.images}
print(json.dumps(pages))
`;

const pagePath = (hub, slug) => join(hub, 'reading', slug, 'index.html');
let hub;
let html;
let scratch;
after(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true });
});
before(() => {
  hub = process.env.VIS_DIAGRAM_HUB;
  if (!hub) {
    scratch = mkdtempSync(join(tmpdir(), 'wtg-diagrams-'));
    hub = join(scratch, 'hub');
    python(['tools/build_site.py', '--mode', 'hub', '--out', hub]);
  }
  const routes = [...Object.keys(readingPages), 'low-story'];
  html = JSON.parse(python(['-c', parseReadingPage, ...routes.map(slug => pagePath(hub, slug))]));
});

const source = readFileSync('edu-hub/site/reading-lessons.js', 'utf8');
const lessons = JSON.parse(source.split('const readingLessons = ')[1].trim().slice(0, -1));

for (const name of diagrams) {
  test(`${name} is small, static SVG and reaches the Hub build unchanged`, () => {
    const svg = readFileSync(join(sourceDir, name));
    assert.ok(svg.length <= maxBytes, `${name} is ${svg.length} bytes`);
    const parsed = JSON.parse(python(['-c', parseSvg], svg));
    assert.equal(parsed.viewBox, '0 0 900 600');
    assert.deepEqual(readFileSync(join(hub, 'assets/diagrams', name)), svg);

    const slug = Object.keys(readingPages).find(slug => readingPages[slug] === name);
    const lesson = lessons.find(item => item.slug === slug);
    const alt = html[pagePath(hub, slug)].images[0]?.attrs.alt;
    const labels = passageLabels[slug] || [];
    for (const label of labels) assert.ok(lesson.passages.join('').includes(label), `${label} is not taught in ${slug}`);
    for (const { q, options } of lesson.questions) {
      for (const text of [q, ...options]) {
        assert.ok(!alt?.includes(text), `${name} alt quotes reading assessment text`);
        assert.ok(labels.includes(text) || !parsed.text.includes(text), `${name} quotes reading assessment text`);
      }
    }
  });
}

for (const [slug, name] of Object.entries(readingPages)) {
  test(`${slug} has a lazy, dimensioned SVG in a hidden post-quiz figure`, () => {
    const { cover, images } = html[pagePath(hub, slug)];
    assert.equal(images.length, 1);
    const [{ attrs, figure }] = images;
    assert.equal(attrs.src, `/assets/diagrams/${name}`);
    assert.equal(attrs.width, '900');
    assert.equal(attrs.height, '600');
    assert.equal(attrs.loading, 'lazy');
    assert.ok(attrs.alt?.trim(), 'alt text must describe the diagram');
    assert.equal(figure?.id, 'reading-diagram');
    assert.equal(figure['data-lesson'], slug);
    assert.ok(Object.hasOwn(figure, 'hidden'));
    assert.equal(cover.length, 1);
    assert.equal(cover[0].src, `/assets/reading-${slug}.webp`);
    assert.equal(cover[0].width, '960');
    assert.equal(cover[0].height, '640');
    assert.equal(cover[0].fetchpriority, 'high');
    assert.notEqual(cover[0].loading, 'lazy');
  });
}

test('illustrated readings use their cover and lessons without art get the genre fallback', () => {
  const illustrated = html[pagePath(hub, 'low-story')];
  assert.equal(illustrated.cover[0]?.src, '/assets/reading-low-story.webp');
  assert.deepEqual(illustrated.images, []);
  // Every current lesson has art, so exercise the generator with a slug that has none.
  const fallback = JSON.parse(python(['-c', `
import json, sys
sys.path.insert(0, 'edu-hub/site')
import pages
print(json.dumps(pages.reading_hero('lesson-without-art', {'genre': '科學'})))
`]));
  assert.match(fallback, /^<div class="lesson-cover hero-art" aria-hidden="true" data-genre="科學">✿ 發現與觀察<\/div>$/);
});
