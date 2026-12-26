"""Builds one offline HTML form per grade so a teacher can review every math question type.

python -X utf8 tools/math_review_pack.py <built hub> --out <folder outside the repository>

Each card shows two real examples as printed, the answer sheet of the first, the units that use the type and the
curriculum codes. The teacher marks a result, writes a comment and exports a CSV. Nothing is sent anywhere.
"""
import argparse, csv, functools, html, http.server, json, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(); parser.add_argument('hub', type=Path); parser.add_argument('--out', type=Path, required=True); parser.add_argument('--channel', default='chrome')
args = parser.parse_args()
if args.out.resolve().is_relative_to(ROOT): sys.exit('--out must be outside the repository')
args.out.mkdir(parents=True, exist_ok=True)
KINDS = {'basic': '基礎', 'applied': '應用', 'data': '素養（圖表與資料）', 'reason': '推理'}
GRADES = {1: '一', 2: '二', 3: '三', 4: '四'}

class Quiet(http.server.SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def log_message(self, *_): pass
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(args.hub))); server.daemon_threads = True
threading.Thread(target=server.serve_forever, daemon=True).start()

DRAW = r"""async grade => {
  const base = [...document.scripts].map(s => s.src).find(s => /math-exam\.js/.test(s)).replace(/math-exam\.js.*/, '');
  const load = name => import(base + name);
  const [{MATH_TEMPLATES}, {MATH_TOPICS}, {MATH_TEXTBOOKS, MATH_PUBLISHERS}, {random}, {renderMathPaper}, {MATH_CURRICULUM}] = await Promise.all(['math-templates.js', 'math-topics.js', 'math-textbooks.js', 'math-engine.js', 'math-layout.js', 'math-curriculum.js'].map(load));
  const paper = document.createElement('div'); paper.className = 'math-paper'; document.querySelector('main').append(paper);
  const draw = async (block, answers) => {
    let n = 0; const items = block.items.map(x => ({...x, number: ++n}));
    await renderMathPaper(paper, {config: {publisher: 'kang-xuan', grade, units: []}, totalPoints: 10, blocks: [{...block, kind: 'data', items}]}, {answers, unitNames: []});
    return [...paper.querySelectorAll('.math-chunk')].map(c => { c.querySelector('h3')?.remove(); return c.innerHTML; }).join('');
  };
  const out = [];
  for (const topic of MATH_TOPICS.filter(t => t.grade === grade)) for (const t of MATH_TEMPLATES.filter(x => x.topic === topic.id)) {
    const [a, b] = [3, 11].map(i => t.build(random((Math.imul(i + 7, 2654435761) >>> 0).toString(16).padStart(8, '0'), t.id)));
    const units = MATH_PUBLISHERS.map(p => `${p.name} ${MATH_TEXTBOOKS.filter(x => x.publisher === p.id && x.grade === grade).flatMap(x => x.units.filter(u => u.topics.includes(topic.id)).map(u => `${u.semester === 1 ? '上' : '下'}第 ${u.number} 單元`)).join('、')}`);
    out.push({id: t.id, topic: topic.name, kind: t.kind, evidence: t.evidence, codes: (t.codes?.length ? t.codes : topic.codes).map(c => `${c} ${MATH_CURRICULUM.find(x => x.code === c).topic}`), units, html: [await draw(a, false), await draw(b, false)], key: await draw(a, true)});
  }
  return out;
}"""
STYLE = """body{margin:0;background:#f4f4f0;font:16px/1.6 system-ui,"Noto Sans TC",sans-serif;color:#222}main{max-width:860px;margin:auto;padding:20px}
.bar{position:sticky;top:0;z-index:2;display:flex;flex-wrap:wrap;gap:12px;align-items:center;padding:10px 20px;background:#fff;border-bottom:1px solid #bbb}button,select{font:inherit;min-height:40px;padding:4px 14px}
.card{margin:18px 0;padding:16px;background:#fff;border:1px solid #bbb;border-radius:6px}.card h3{margin:0;font-size:18px}.meta{margin:4px 0 12px;font-size:14px;color:#444}
.examples{display:grid;gap:14px}.examples>div{box-sizing:border-box;max-width:200mm;min-width:0;border:1px solid #ddd;padding:8px;overflow-x:auto}.examples .math-page{width:auto;height:auto;margin:0;padding:0;border:0;display:block}
fieldset{margin:12px 0 0;border:1px solid #bbb}fieldset label{display:inline-block;margin:4px 14px 4px 0;min-height:32px}textarea{box-sizing:border-box;width:100%;min-height:52px;font:inherit}.first{color:#8a3000;font-weight:700}
@media print{.bar{position:static}.bar button,.bar select{display:none}.card{break-inside:avoid}}"""
SCRIPT = r"""const key='math-review-'+document.body.dataset.grade,cards=[...document.querySelectorAll('.card')];
let saved={};try{saved=JSON.parse(localStorage.getItem(key))||{}}catch{}
const read=c=>({result:c.querySelector('input[type=radio]:checked')?.value||'',level:c.querySelector('select').value,note:c.querySelector('textarea').value});
const count=()=>{document.querySelector('#done').textContent=cards.filter(c=>read(c).result).length+'／'+cards.length};
for(const c of cards){const s=saved[c.id];if(s){const r=c.querySelector(`input[value="${s.result}"]`);if(r)r.checked=true;c.querySelector('select').value=s.level;c.querySelector('textarea').value=s.note}
c.addEventListener('input',()=>{saved[c.id]=read(c);try{localStorage.setItem(key,JSON.stringify(saved))}catch{}count()})}count();
document.querySelector('#show').onchange=e=>cards.forEach(c=>c.hidden=e.target.value==='first'&&!c.dataset.first||e.target.value==='open'&&!!read(c).result);
document.querySelector('#save').onclick=()=>{const q=v=>'"'+String(v).replace(/^[=+\-@]/,"'$&").replaceAll('"','""')+'"';
const rows=[['題型','結果','難度','意見'],...cards.map(c=>{const r=read(c);return[c.id,r.result,r.level,r.note]})];const a=document.createElement('a');
a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(q).join(',')).join('\r\n')],{type:'text/csv'}));a.download=key+'.csv';a.click()};"""
esc = html.escape
scores = {row['id']: row for row in csv.DictReader((ROOT / 'docs/math-300/QA-SCORES.csv').open(encoding='utf-8-sig'))}
css = '\n'.join(p.read_text(encoding='utf-8') for p in [ROOT / 'edu-hub/site/math-exam.css'])

def card(t):
    s = scores.get(t['id'], {}); first = s.get('teacher_first') == 'yes'
    return f"""<section class="card" id="{t['id']}"{' data-first="1"' if first else ''}><h3>{esc(t['id'])}　{esc(t['topic'])}｜{KINDS[t['kind']]}{'　<span class="first">優先審</span>' if first else ''}</h3>
<p class="meta">想看的能力：{esc(t['evidence'])}<br>課綱：{esc('；'.join(t['codes']))}<br>單元：{esc('｜'.join(t['units']))}</p>
<div class="examples">{''.join(f'<div class="math-paper-part"><article class="math-page">{x}</article></div>' for x in t['html'])}</div>
<details><summary>第一個例子的答案與給分</summary><div class="examples"><div><article class="math-page math-answers">{t['key']}</article></div></div></details>
<fieldset><legend>審查結果</legend>{''.join(f'<label><input type="radio" name="{t["id"]}" value="{v}"> {v}</label>' for v in ('可以用', '小修後可用', '不能用'))}
<label>難度 <select><option value=""></option><option>太簡單</option><option>適合</option><option>太難</option></select></label>
<textarea aria-label="意見" placeholder="意見：答案、題意、條件、進度、用詞"></textarea></fieldset></section>"""

with sync_playwright() as p:
    browser = p.chromium.launch(channel=args.channel)
    def build(grade):
        page = browser.new_page(viewport={'width': 1360, 'height': 900}); page.goto(f'http://127.0.0.1:{server.server_port}/tools/math-exam/', wait_until='networkidle')
        cards = page.evaluate(DRAW, grade); page.close()
        first = sum(scores.get(t['id'], {}).get('teacher_first') == 'yes' for t in cards)
        doc = f"""<!DOCTYPE html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{GRADES[grade]}年級數學題型審查表</title><style>{css}
{STYLE}</style><body data-grade="{grade}"><div class="bar"><strong>{GRADES[grade]}年級數學題型審查表</strong><span>已審 <b id="done"></b></span><select id="show" aria-label="顯示"><option value="all">全部 {len(cards)} 種</option><option value="first">優先審 {first} 種</option><option value="open">還沒審的</option></select><button id="save">匯出結果 CSV</button></div>
<main><p>每種題型列兩個實際例子，數字會隨機改變。請看：答案對不對、題意與條件清不清楚、有沒有超出進度、用詞與情境合不合適、難度適不適合。結果只存在這台電腦的瀏覽器，請按「匯出結果 CSV」交回。題目由 AI 撰寫，AI 審題不能代替老師的判斷。</p>{''.join(map(card, cards))}</main><script>{SCRIPT}</script></body></html>"""
        path = args.out / f'math-review-grade-{grade}.html'; path.write_text(doc, encoding='utf-8', newline='\n'); print(path.name, len(cards), 'types', first, 'first')
    for grade in GRADES: build(grade)
    browser.close()
