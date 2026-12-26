"""Grade 5-6 candidates on real A4 paper: the site's own renderer and print styles, served from the source tree.

The site itself has no grade 5-6 questions or figures; this server adds them only for this test.
Usage: python tests/math_g56_paper.py chrome|chromium|webkit [--out directory] [--shots file.json] [--cards file.json]
"""
import argparse, json, functools, http.server, tempfile, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(); parser.add_argument('channel'); parser.add_argument('--out'); parser.add_argument('--shots', help='JSON file {question kind: [seed numbers]}: also save these questions as pictures, for reviewers')
parser.add_argument('--cards', help='write every question kind as HTML, two examples and the answers of the first, for tools/human_review_pack.py')
args = parser.parse_args()
ROOT = Path(__file__).resolve().parents[1]; SITE = '/edu-hub/site/'
OUT = Path(args.out or tempfile.mkdtemp()).resolve(); OUT.mkdir(parents=True, exist_ok=True)
PAGE = f"""<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>paper</title>
<link rel="stylesheet" href="{SITE}print-system.css"><link rel="stylesheet" href="{SITE}math-exam.css">
<body><main id="main" class="math-exam"><div class="math-layout"><section id="math-result" class="math-result"><div id="math-preview"><div id="math-pages" class="math-paper"></div></div></section></div></main>
<script type="module">
import {{TEMPLATES}} from '/tests/fixtures/math-g56-candidates.mjs';
import {{MATH_CURRICULUM}} from '{SITE}math-curriculum.js';
import {{random, scaleRubric}} from '{SITE}math-engine.js';
import {{renderMathPaper}} from '{SITE}math-layout.js';
const seedOf = i => (Math.imul(i + 1, 2654435761) >>> 0).toString(16).padStart(8, '0');
const KINDS = ['basic', 'applied', 'data', 'reason'];
// One paper holds up to 20 question kinds; together the papers of a grade show every kind once.
window.papers = grade => Math.ceil(TEMPLATES.filter(t => t.id[0] === 'ef'[grade - 5]).length / 20);
// The same scaling as the exam page.
const fit = () => {{ const area = document.querySelector('#math-preview'), paper = document.querySelector('#math-pages'); area.style.setProperty('--math-zoom', 1); const zoom = Math.min(1, area.clientWidth / (210 / 25.4 * 96)); area.style.setProperty('--math-zoom', zoom); area.style.setProperty('height', `${{Math.ceil(paper.offsetHeight * zoom)}}px`); }};
window.draw = async (grade, part, answers, run) => {{
  const all = TEMPLATES.filter(t => t.id[0] === 'ef'[grade - 5]), count = papers(grade);
  const list = all.filter((_, i) => i % count === part).sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind));
  let number = 0;
  const blocks = list.map(t => {{ const b = t.build(random(seedOf(run), t.id)); return {{...b, kind: t.kind, evidence: t.evidence, curriculumCodes: t.codes, performanceCodes: [...new Set(t.codes.flatMap(c => MATH_CURRICULUM.find(x => x.code === c).performanceCodes ?? []))], items: b.items.map(x => ({{...x, number: ++number, points: 5, rubric: scaleRubric(x.rubric, 5)}}))}}; }});
  const box = document.querySelector('#math-pages');
  await renderMathPaper(box, {{examId: 'CANDIDATE', seed: seedOf(run), engineVersion: 'candidate', config: {{grade, publisher: 'kang-xuan', units: ['1-1']}}, totalPoints: number * 5, blocks}}, {{answers, unitNames: ['離線候選，未經教師審閱']}});
  fit(); return {{ids: list.map(t => t.id), items: box.querySelectorAll('.math-item').length, pages: box.querySelectorAll('.math-page').length, text: box.innerText}};
}};
window.pictured = TEMPLATES.filter(t => {{ const f = t.build(random(seedOf(1), t.id)).figure; return f && f.type !== 'table'; }}).map(t => t.id);
window.ready = true;
</script></body></html>"""


class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def log_message(self, *_): pass

    def do_GET(self):
        path = self.path.split('?')[0]; body = kind = None
        if path == '/paper': body, kind = PAGE, 'text/html'
        elif path == SITE + 'math-figures-upper.js':
            text = (ROOT / path[1:]).read_text(encoding='utf-8')
            assert 'export const FIGURES = {' in text and 'export const FIGURE_NAMES = {' in text
            body = "import {FIGURES as MORE, FIGURE_NAMES as MORE_NAMES} from '/tests/fixtures/math-g56-candidates.mjs';\n" + text.replace('export const FIGURES = {', 'export const FIGURES = {...MORE, ').replace('export const FIGURE_NAMES = {', 'export const FIGURE_NAMES = {...MORE_NAMES, '); kind = 'text/javascript'
        elif path == SITE + 'math-layout.js':
            text = (ROOT / path[1:]).read_text(encoding='utf-8'); assert "4: '四年級'}" in text
            body, kind = text.replace("4: '四年級'}", "4: '四年級', 5: '五年級', 6: '六年級'}"), 'text/javascript'
        elif path.endswith(('.js', '.mjs')) and (ROOT / path[1:]).is_file(): body, kind = (ROOT / path[1:]).read_text(encoding='utf-8'), 'text/javascript'
        if body is None: return super().do_GET()
        data = body.encode(); self.send_response(200); self.send_header('Content-Type', kind + '; charset=utf-8'); self.send_header('Content-Length', str(len(data))); self.end_headers(); self.wfile.write(data)


# Anything outside its page, wider than its row or drawn over the next part.
LAYOUT = """() => { const bad = []; document.querySelectorAll('.math-page').forEach((page, n) => {
  const box = page.getBoundingClientRect(), body = page.querySelector('.math-body').getBoundingClientRect();
  if (Math.abs(box.height / box.width - 297 / 210) > .005) bad.push([n, 'shape']);
  const parts = [...page.querySelectorAll('.math-item, .math-head, h3')].map(e => [e, e.getBoundingClientRect()]);
  for (const [e, r] of parts) if (r.bottom > body.bottom + 1 || r.right > body.right + 1 || r.left < body.left - 1) bad.push([n, 'outside', e.textContent.slice(0, 40)]);
  parts.forEach(([a, x], i) => parts.slice(i + 1).forEach(([b, y]) => { if (Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1) bad.push([n, 'overlap', a.textContent.slice(0, 30), b.textContent.slice(0, 30)]); }));
  for (const item of page.querySelectorAll('.math-item-body')) { const r = item.getBoundingClientRect(), rows = [...item.children].map(e => e.getBoundingClientRect());
    for (const c of [...item.querySelectorAll('svg, span, p, table')].map(e => e.getBoundingClientRect())) if (c.right > r.right + 1.5 || c.bottom > r.bottom + 1.5) { bad.push([n, 'wide', item.textContent.slice(0, 40)]); break; }
    rows.forEach((a, i) => { if (i && a.top < rows[i - 1].bottom - 1) bad.push([n, 'rows', item.textContent.slice(0, 40)]); }); }
  for (const t of page.querySelectorAll('svg text')) { const s = t.ownerSVGElement.getBoundingClientRect(), r = t.getBoundingClientRect(); if (r.left < s.left - 1 || r.right > s.right + 1 || r.top < s.top - 2 || r.bottom > s.bottom + 2) bad.push([n, 'cut', t.textContent]); }
}); return bad; }"""
HIDDEN = ['答案：', '給分', '想法：', '也算對', '常見錯誤']

server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(ROOT))); threading.Thread(target=server.serve_forever, daemon=True).start()
bad, seen = [], set()
with sync_playwright() as p:
    browser = p.webkit.launch() if args.channel == 'webkit' else p.chromium.launch(channel=None if args.channel == 'chromium' else args.channel)
    page = browser.new_page(viewport={'width': 1280, 'height': 900}); page.on('pageerror', lambda e: bad.append(str(e)))
    page.goto(f'http://127.0.0.1:{server.server_port}/paper'); page.wait_for_function('window.ready')
    for grade in (5, 6):
        for part in range(page.evaluate('g => papers(g)', grade)):
            for run in range(3):
                for answers in (False, True):
                    info = page.evaluate('a => draw(...a)', [grade, part, answers, run]); where = (grade, part, run, 'answers' if answers else 'student')
                    bad += [(where, x) for x in page.evaluate(LAYOUT)]
                    if info['items'] != len(info['ids']): bad.append((where, 'items', info['items']))
                    if '{' in info['text'] or 'undefined' in info['text']: bad.append((where, 'raw text', info['text'][max(0, max(info['text'].find('{'), info['text'].find('undefined')) - 60):][:120]))
                    if not answers and any(w in info['text'] for w in HIDDEN): bad.append((where, 'answer on the student paper'))
                    if answers and info['text'].count('答案：') < len(info['ids']): bad.append((where, 'answers missing'))
                    seen.update(info['ids'])
                    if run == 0 and args.channel != 'webkit': page.pdf(path=OUT / f"g{grade}-{part + 1}-{where[3]}.pdf", prefer_css_page_size=True, print_background=False)
    for width in (360, 390):
        page.set_viewport_size({'width': width, 'height': 800}); page.evaluate('a => draw(...a)', [6, 0, False, 0])
        if page.evaluate('document.documentElement.scrollWidth') > width + 1: bad.append((width, 'page wider than the phone', page.evaluate('document.documentElement.scrollWidth')))
        page.screenshot(path=OUT / f'phone-{width}.png')
    if args.shots:
        page = browser.new_page(viewport={'width': 1280, 'height': 1000}, device_scale_factor=1.8); page.on('pageerror', lambda e: bad.append(str(e)))
        page.goto(f'http://127.0.0.1:{server.server_port}/paper'); page.wait_for_function('window.ready')
        page.evaluate("""async () => { const {TEMPLATES} = await import('/tests/fixtures/math-g56-candidates.mjs'); const {random} = await import('/edu-hub/site/math-engine.js'); const {renderMathPaper} = await import('/edu-hub/site/math-layout.js');
          window.one = async (id, run) => { const t = TEMPLATES.find(x => x.id === id), b = t.build(random((Math.imul(run + 1, 2654435761) >>> 0).toString(16).padStart(8, '0'), id)); await renderMathPaper(document.querySelector('#math-pages'), {config: {grade: id[0] === 'e' ? 5 : 6, publisher: 'kang-xuan', units: ['1-1']}, totalPoints: 5, blocks: [{...b, kind: 'reason', items: b.items.map(x => ({...x, number: 1, points: 5}))}]}, {answers: false, unitNames: ['x']}); const area = document.querySelector('#math-preview'); area.style.cssText = 'width:900px;max-width:none;height:3000px;--math-zoom:1'; }; }""")
        for ident, runs in json.loads(Path(args.shots).read_text(encoding='utf8')).items():
            for n, run in enumerate(runs):
                page.evaluate('a => one(...a)', [ident, run])
                if page.evaluate("document.querySelector('.math-item').getBoundingClientRect().right > document.querySelector('#math-preview').getBoundingClientRect().right"): bad.append((ident, run, 'the saved picture is cut off'))
                page.locator('.math-item').first.screenshot(path=OUT / f'{ident}.{n}.png')
    if args.cards:
        page.set_viewport_size({'width': 1280, 'height': 1000})
        cards = page.evaluate("""async () => { const {TEMPLATES} = await import('/tests/fixtures/math-g56-candidates.mjs'); const {random} = await import('/edu-hub/site/math-engine.js'); const {renderMathPaper} = await import('/edu-hub/site/math-layout.js'); const {MATH_CURRICULUM} = await import('/edu-hub/site/math-curriculum.js');
          const box = document.querySelector('#math-pages');
          const one = async (t, i, answers) => { const b = t.build(random((Math.imul(i + 7, 2654435761) >>> 0).toString(16).padStart(8, '0'), t.id)); await renderMathPaper(box, {config: {grade: t.id[0] === 'e' ? 5 : 6, publisher: 'kang-xuan', units: ['1-1']}, totalPoints: 10, blocks: [{...b, kind: 'data', items: b.items.map((x, n) => ({...x, number: n + 1}))}]}, {answers, unitNames: []}); return [...box.querySelectorAll('.math-chunk')].map(c => { c.querySelector('.math-about')?.remove(); c.querySelector('h3')?.remove(); return c.innerHTML; }).join(''); };
          const out = []; for (const t of TEMPLATES) out.push({id: t.id, kind: t.kind, evidence: t.evidence, codes: t.codes.map(c => `${c} ${MATH_CURRICULUM.find(x => x.code === c).topic}`), html: [await one(t, 3, false), await one(t, 11, false)], key: await one(t, 3, true)}); return out; }""")
        Path(args.cards).write_text(json.dumps(cards, ensure_ascii=False), encoding='utf-8')
    total = page.evaluate("import('/tests/fixtures/math-g56-candidates.mjs').then(m => m.TEMPLATES.length)")
    browser.close()
assert len(seen) == total, (len(seen), total)
assert not bad, bad[:30]
print(f'{args.channel}: {total} question kinds on A4, student and answer papers, 3 rounds: PASS ({OUT})')
