"""Offline first-pass supplement for human_review_pack.py. Run on the integrated, clean candidate."""
import argparse
import hashlib
import html
import json
from pathlib import Path
import subprocess

from review_form import FORM, SCRIPT, STYLE, WHO

ROOT = Path(__file__).resolve().parents[1]
SAMPLES = """
import {drillChoices, generateMathDrill} from './edu-hub/site/math-drill.js';
import {random} from './edu-hub/site/math-engine.js';
import {TEMPLATES} from './edu-hub/site/math-upper-questions.js';
import {replaceHomophoneSingles} from './edu-hub/site/homophone-phrases.js';

const seed = '00000012';
const cards = [];
for (const grade of [1, 2]) {
  for (const choice of drillChoices('kang-xuan', grade)) {
    if (choice.skills.length !== 1) continue;
    const paper = generateMathDrill({publisher:'kang-xuan', grade, drill:choice.id, count:10}, seed);
    const block = paper.blocks[0];
    cards.push({id:block.templateId, label:choice.name,
      note:'康軒 ' + grade + ' 年級 ' + block.curriculumCodes.join('、') + '。確認教學順序、算法與常見錯誤提示。',
      items:paper.blocks.slice(0, 2).map(b => b.items[0])});
  }
}
if (cards.length !== 6) throw Error('Review the new drill inventory before issuing cards.');
for (const [id, note] of [
  ['e-fracdiv-a1', '每份的長度與占全長的比例能否區分？'],
  ['e-r5-frdiv-r1', '能否由等分推得乘法算式？錯誤提示是否合理？'],
  ['f-solve-a1', '請核對康軒六下第 5 單元與六上第 3 單元，哪一處已教此解法？']
]) {
  const t = TEMPLATES.find(t => t.id === id);
  const data = t.build(random(seed, id));
  if (data.context || data.figure || data.items.some(i => i.figure)) throw Error('Needs full renderer: ' + id);
  cards.push({id, label:t.evidence, note:t.codes.join('、') + '。' + note, items:data.items});
}
const words = [
  ['ta', '它牠', 'ㄊㄚ', '翰林三上第 1 課。只給注音，能分辨兩題嗎？另記建議的完整語境。'],
  ['shi', '視適', 'ㄕˋ', '換詞後能否唯一作答？請另舉一個可能答案。'],
  ['li', '力麗氣', 'ㄌㄧˋ', '同卷也考「氣」。請檢查相鄰的字是否洩題。']
];
for (const [id, chars, sound, note] of words) {
  const singles = [...chars].map(word => ({word, pronunciation:[word === '氣' ? 'ㄑㄧˋ' : sound], blanks:[1]}));
  const {entries} = replaceHomophoneSingles(singles);
  cards.push({id:'homophone-' + id, label:'同音字辨識', note, items:entries.map(e => ({
    prompt:[...e.word].map((c,i) => e.blanks.includes(i+1) ? '（' + e.pronunciation[i] + '）' : c).join(''),
    solution:[e.word]
  }))});
}
console.log(JSON.stringify(cards));
"""


def render_card(card):
    key = html.escape(card['id'])
    digest = hashlib.sha256(json.dumps(card, sort_keys=True, ensure_ascii=False).encode()).hexdigest()
    prompts, explanations = [], []
    for item in card['items']:
        options = '　'.join(item.get('response', {}).get('options', []))
        prompts.append(f"<li>{html.escape(item['prompt'])} {html.escape(options)}</li>")
        notes = [*item['solution'], item.get('accepts')]
        if item.get('mistake'):
            notes.append('常見錯誤：' + item['mistake'])
        explanations.append('<li>' + html.escape(' '.join(filter(None, notes))) + '</li>')
    label = '原始用字（此組出卷會被擋下）' if key == 'homophone-ta' else '核對答案與說明'
    return f"""<section class="card" id="{key}" data-hash="{digest}" data-version="EDU-NEXT-12H">
    <h3>{html.escape(card['label'])}　{key}</h3>
    <ol>{''.join(prompts)}</ol><p>{html.escape(card['note'])}</p>
    <details><summary>{label}</summary><ol>{''.join(explanations)}</ol></details>
    {FORM.replace('{key}', key)}</section>"""


def build(root, revision):
    samples = subprocess.run(['node', '--input-type=module', '-e', SAMPLES], cwd=root,
                             check=True, encoding='utf-8', capture_output=True)
    cards = json.loads(samples.stdout)
    if len({c['id'] for c in cards}) != len(cards):
        raise ValueError('Duplicate review ID')
    return f"""<!doctype html><html lang="zh-Hant"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>字樹花園｜優先審題表</title><style>{STYLE}</style>
    <body data-key="edu-next-12h" data-pack="{revision}">
    <div class="bar">{WHO}<span>已審 <b id="done"></b></span>
    <select id="show" aria-label="顯示"><option value="all">全部</option><option value="open">待審</option></select>
    <button id="save">匯出結果 CSV</button></div>
    <main><h1>字樹花園｜優先審題表</h1>
    <p>先選角色。請先獨立作答再展開核對。數學分數以 [分子/分母] 表示，國語括號請填國字。
    每張卡只審題意與解法，作答空間請對照實際試卷。填完請匯出 CSV，資料留在本機。</p>
    <p>版本 {revision}，數學種子 00000012。尚待真人審題。</p>
    {''.join(map(render_card, cards))}</main><script>{SCRIPT}</script></body></html>"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    if args.out.resolve().is_relative_to(ROOT):
        parser.error('Use an output path outside the checkout.')
    if subprocess.check_output(['git', 'status', '--porcelain'], cwd=ROOT):
        parser.error('Commit first to bind results to an exact candidate.')
    revision = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip()
    page = build(ROOT, revision)
    with args.out.open('x', encoding='utf-8') as output:
        output.write(page)


if __name__ == '__main__':
    main()
