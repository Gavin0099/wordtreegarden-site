"""Builds the offline pack for the checks only people can do: teachers, parents and real devices.

python -X utf8 tools/human_review_pack.py <built hub> --out <new folder outside the repository>

One index with the exact commit, the math question types (grade 5-6 candidates included), the lesson stories, the idioms
and the character questions,
and a sheet for phones and printers. AI reviews are shown as AI reviews; every human result starts empty.
"""
import argparse, hashlib, html, json, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from review_form import SCRIPT, STYLE, WHO, FORM  # noqa: E402

parser = argparse.ArgumentParser(); parser.add_argument('hub', type=Path); parser.add_argument('--out', type=Path, required=True); parser.add_argument('--channel', default='chrome')
args = parser.parse_args()
OUT = args.out.resolve()
if OUT.is_relative_to(ROOT): sys.exit('--out must be outside the repository')
if OUT.exists(): sys.exit(f'{OUT} already exists')
git = lambda *a: subprocess.run(['git', '-C', str(ROOT), *a], check=True, capture_output=True, text=True).stdout.strip()
if git('status', '--porcelain'): sys.exit('Commit first: the pack names one exact version.')
SHA = git('rev-parse', 'HEAD')
math_pack = subprocess.run(
    [sys.executable, '-X', 'utf8', str(ROOT / 'tools/math_review_pack.py'), str(args.hub),
     '--out', str(OUT), '--channel', args.channel],
)
if math_pack.returncode:
    sys.exit(math_pack.returncode)

DATA = json.loads(subprocess.run(['node', '--input-type=module', '-e', """
const at = p => import(new URL(p, process.argv[1]).href);
const [{IDIOM_BANK, IDIOM_BANK_VERSION}, {CHARACTER_BANK, CHARACTER_BANK_VERSION}, stories] = await Promise.all(['edu-hub/site/idiom-bank.js', 'edu-hub/candidates/characters/character-bank.js', 'edu-hub/site/context-exam-lesson-stories.js'].map(at));
console.log(JSON.stringify({idioms: IDIOM_BANK, idiomVersion: IDIOM_BANK_VERSION, characters: CHARACTER_BANK, characterVersion: CHARACTER_BANK_VERSION, stories: Object.values(stories).find(Array.isArray)}));
""", ROOT.as_uri() + '/'], check=True, capture_output=True, text=True, encoding='utf-8').stdout)
record = lambda path, name, key: {r[key]: r for r in json.loads((ROOT / path).read_text(encoding='utf-8'))[name]}
GRADES, BANDS = '零一二三四五六', {'low': '低年級', 'middle': '中年級', 'high': '高年級'}
esc = html.escape
P = lambda label, text: f'<p><b>{label}</b>　{esc(text)}</p>'


def card(key, version, title, body, ai, answer='', first=False):
    fingerprint = hashlib.sha256((version + title + body + answer).encode('utf-8')).hexdigest()
    return f"""<section class="card" id="{esc(key)}" data-hash="{fingerprint}" data-version="{esc(version)}" data-ai="{esc(ai)}"{' data-first="1"' if first else ''}><h3>{esc(key)}　{esc(title)}{'　<span class="first">優先審</span>' if first else ''}</h3><p class="meta">內容版本 {esc(version)}｜AI 審查：{esc(ai)}（不算老師審查）</p>{body}
{f'<details><summary>答案與解析</summary>{answer}</details>' if answer else ''}{FORM.replace('{key}', esc(key))}</section>"""


def write(name, title, cards, ask, css=''):
    first = sum('data-first="1"' in c for c in cards)
    doc = f"""<!DOCTYPE html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{title}</title><style>{css}
{STYLE}</style><body data-key="{name}" data-pack="{SHA}"><div class="bar"><strong>{title}</strong>{WHO}<span>已審 <b id="done"></b></span><select id="show" aria-label="顯示"><option value="all">全部 {len(cards)} 筆</option>{f'<option value="first">優先審 {first} 筆</option>' if first else ''}<option value="open">還沒審的</option></select><button id="save">匯出結果 CSV</button></div>
<main><p>{ask}結果只存在這台電腦的瀏覽器，請按「匯出結果 CSV」交回。版本 {SHA[:8]}。</p>{''.join(cards)}</main><script>{SCRIPT}</script></body></html>"""
    (OUT / f'{name}.html').write_text(doc, encoding='utf-8', newline='\n')
    print(f'{name}.html', len(cards))
    return f'<li><a href="{name}.html">{title}</a>：{len(cards)} 筆</li>'


PUBLISHER = {'kangxuan': '康軒', 'nanyi': '南一', 'hanlin': '翰林'}
story_reviews = record('docs/story-quality/reviews.json', 'stories', 'id')
links = {'math': [f'<li><a href="math-review-grade-{g}.html">{GRADES[g]}年級數學題型</a>：頁面上方可以選「優先審」{n} 種</li>' for g, n in ((1, 2), (2, 7), (3, 40), (4, 44))], 'story': [], 'chinese': []}
# The paper test draws the grade 5-6 candidates, so a teacher sees exactly what the test checked.
CARDS = OUT / 'g56.json'
subprocess.run([sys.executable, '-X', 'utf8', str(ROOT / 'tests/math_g56_paper.py'), args.channel, '--out', str(OUT / 'pdf-math-grade-5-6'), '--cards', str(CARDS)], check=True)
g56_reviews, css = record('docs/math-300/g56-reviews.json', 'templates', 'id'), (ROOT / 'edu-hub/site/math-exam.css').read_text(encoding='utf-8')
KINDS = {'basic': '基礎', 'applied': '應用', 'data': '素養（圖表與資料）', 'reason': '推理'}
all_candidates = json.loads(CARDS.read_text(encoding='utf-8'))
def risk(t):
    r = g56_reviews.get(t['id'])
    reasons = []
    if r is None or r.get('status', '').upper() in ('DRAFT', 'UNVERIFIED'): reasons.append('新題型或草稿，尚無有效審查紀錄')
    if r and r.get('gates'): reasons.append('R5、R6 新寫或改寫')
    if r and r.get('rounds', 0) > 2: reasons.append(f"曾經 {r['rounds']} 輪修審")
    if t['kind'] in ('reason', 'data'): reasons.append('推理或圖表資料')
    if any(word in (str(t['codes']) + t['evidence']) for word in ('分數', '小數', '單位', '換算', '比例', '速率')): reasons.append('分數、小數或單位換算等複雜概念')
    return reasons or ['一般題型，依編號補足優先清單']
def rank(t):
    r = g56_reviews.get(t['id'])
    reasons = risk(t)
    return (-(8 if r is None or r.get('status', '').upper() in ('DRAFT', 'UNVERIFIED') or r.get('gates') else 0) - (4 if r and r.get('rounds', 0) > 2 else 0) - (2 if t['kind'] in ('reason', 'data') else 0) - (1 if any('複雜概念' in x for x in reasons) else 0), t['id'])
if len(all_candidates) < 30 or len({t['id'] for t in all_candidates}) != len(all_candidates):
    sys.exit('候選題型不足 30 種或編號重複，無法產生優先審查包')
priority = {t['id'] for t in sorted(all_candidates, key=rank)[:30]}
for grade, mark in ((5, 'e'), (6, 'f')):
    cards = []
    for t in sorted((x for x in all_candidates if x['id'][0] == mark), key=rank):
        r = g56_reviews.get(t['id'])
        snapshot = hashlib.sha256(json.dumps(t, ensure_ascii=False, sort_keys=True, separators=(',', ':')).encode('utf-8')).hexdigest()
        version = f"{r.get('version', 'unknown')}-{r['hash']}" if r and r.get('hash') else f'DRAFT-snapshot-{snapshot}'
        reviewed = bool(r and r.get('status', '').upper() not in ('DRAFT', 'UNVERIFIED') and r.get('blind') == 'match' and r.get('solver') and r.get('secondQa') and r.get('hash'))
        ai = f"{r['solver']} 求解相符，{r['secondQa']} 第二次審查通過（歷史紀錄，須確認內容未變）" if reviewed else 'DRAFT／未驗證：缺少有效審查紀錄，不得標為通過'
        body = P('優先依據', '；'.join(risk(t))) + P('想看的能力', t['evidence']) + P('課綱', '；'.join(t['codes'])) + '<div class="examples">' + ''.join(f'<div class="math-paper-part"><article class="math-page">{x}</article></div>' for x in t['html']) + '</div>'
        cards.append(card(t['id'], version, KINDS[t['kind']], body, ai, f'<div class="examples"><div><article class="math-page math-answers">{t["key"]}</article></div></div>', t['id'] in priority))
    links['math'].append(write(f'math-candidates-grade-{grade}', f'{GRADES[grade]}年級數學候選題型（未公開）', cards, '兩個年級合計優先審 30 種；排序依新寫或改寫的題型、修審輪次、推理或圖表、複雜概念，並以編號決定同分順序。請確認答案、條件、課綱和難度。', css))
CARDS.unlink()
total = 0
for grade in range(1, 7):
    rows = [s for s in DATA['stories'] if s['id'].startswith(f'g{grade}s')]
    total += len(rows)
    cards = []
    for s in rows:
        r = story_reviews[s['id']]; _, publisher, number = s['id'].split('-')
        cards.append(card(s['id'], r['text'], f"{PUBLISHER.get(publisher, publisher)}第 {int(number)} 課｜{s['title']}", ''.join(f'<p>{esc(p)}</p>' for p in s['paragraphs']), '、'.join(x['by'] for x in r['reviews']) + ' 通過'))
    links['story'].append(write(f'story-grade-{grade}', f'{GRADES[grade]}年級原創短文審查表', cards, '請看：句子自不自然、故事說不說得通、常識對不對、適不適合這個年級。低年級請另外抽幾篇，在考卷頁看注音。'))
assert total == len(DATA['stories']), 'a story has no grade'
MARK = '①②③'
idiom_reviews, character_reviews = record('docs/idioms/reviews.json', 'idioms', 'idiomId'), record('docs/characters/reviews.json', 'questions', 'id')
for band, name in BANDS.items():
    cards = []
    for e in (x for x in DATA['idioms'] if x['gradeBand'] == band):
        q = {t['type']: t for t in e['questionTemplates']}
        choices = lambda t: '　'.join(f'{m} {o}' for m, o in zip(MARK, t['options']))
        body = P('意思', e['originalMeaning']) + P('注音', ' '.join(e['zhuyin'])) + P('寫國字', q['fill']['sentence']) + P('選意思', choices(q['meaning'])) + P('選成語', q['context']['prompt'] + '　' + choices(q['context']))
        answer = ''.join(P(label, (MARK[q[t]['answer']] if t != 'fill' else e['term']) + '　' + q[t]['explanation']) for t, label in (('fill', '寫國字'), ('meaning', '選意思'), ('context', '選成語')))
        r = idiom_reviews[e['idiomId']]
        cards.append(card(e['idiomId'], f"{e['contentVersion']}-{r['hash']}", e['term'], body, f"{r['reviewer']} 盲答相符", answer))
    note = '請特別決定「言行一致」：教育部《重編國語辭典修訂本》的「行」注ㄒㄧㄥˋ，《國語辭典簡編本》的「言行」注ㄒㄧㄥˊ，兩本不一致。考卷不考這個字，也不印它的注音，要用哪一個由老師決定。也請看這類抽象成語放在這個年段合不合適。' if band == 'high' else '低年級考卷上每個字都有注音，注音請看附的 PDF。' if band == 'low' else ''
    links['chinese'].append(write(f'idiom-{band}', f'{name}成語審查表', cards, '請看：答案是不是只有一個、意思對不對、句子自不自然、適不適合這個年段。同一張考卷上，要寫的整個成語不會出現在別題，但「心、小、不」這種常用字可能會，請看這樣能不能接受。' + note))
cards = []
for e in DATA['characters']:
    r = character_reviews[e['id']]
    cards.append(card(e['id'], f"{e['contentVersion']}-{r['hash']}", BANDS[e['gradeBand']], P('題目', e['prompt']) + P('選項', '　'.join(f'{m} {o}' for m, o in zip(MARK, e['options']))), f"{r['reviewer']} 盲答相符", P('答案', f"{MARK[e['answer']]}　{e['explanation']}")))
links['chinese'].append(write('characters', '部首、部件與選字審查表（離線候選）', cards, '請看：部首和部件對不對、答案是不是只有一個、適不適合這個年段。考卷上的選項順序會不同。'))

DEVICES = [('iPhone Safari', '打開、產生、列印或存成 PDF'), ('iPhone LINE 內建瀏覽器', '有沒有提示改用 Safari，照做能不能列印'), ('iPhone Facebook 內建瀏覽器', '同上'), ('Android Chrome', '打開、產生、列印或存成 PDF'), ('Android LINE 內建瀏覽器', '有沒有提示改用 Chrome，照做能不能列印'), ('Android Facebook 內建瀏覽器', '同上'),
           ('黑白印表機 A4、比例 100%', '尺規 10 公分量起來是 10 公分；每張紙一頁；字和圖沒有被切掉'), ('南一四年級上學期期末 20 題', 'wordtreegarden.com/tools/math-exam/：學生卷和答案卷同一個編號、題目相同、圖清楚')]
rows = ''.join(f'<tr><td>{a}</td><td>{b}</td><td></td><td>還沒做</td><td></td></tr>' for a, b in DEVICES)
(OUT / 'devices.html').write_text(f"""<!DOCTYPE html><html lang="zh-Hant"><meta charset="utf-8"><title>手機與印表機檢查表</title><style>body{{font:15px/1.6 system-ui,"Noto Sans TC",sans-serif;max-width:190mm;margin:10mm auto}}table{{width:100%;border-collapse:collapse}}td,th{{border:1px solid #666;padding:6px;text-align:left;vertical-align:top}}td:nth-child(3),td:nth-child(5){{width:34mm}}</style>
<h1>手機與印表機檢查表</h1><p>版本 {SHA[:8]}　日期：＿＿＿＿＿＿（勿填姓名或其他身分資料）</p><table><tr><th>裝置</th><th>要做什麼</th><th>型號與系統版本</th><th>結果</th><th>問題或照片</th></tr>{rows}</table><p>請把「還沒做」改寫成「正常」或「有問題」。電腦上的瀏覽器模擬不能代替這張表。</p></html>""", encoding='utf-8', newline='\n')
(OUT / 'index.html').write_text(f"""<!DOCTYPE html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>真人審查包</title><style>body{{font:16px/1.7 system-ui,"Noto Sans TC",sans-serif;max-width:760px;margin:auto;padding:20px;color:#222}}h2{{margin-top:28px}}</style>
<h1>真人審查包</h1><p>固定版本：<code>{SHA}</code></p><p>裡面的 AI 審查只供參考。<b>老師、家長、孩子、實體手機與印表機的結果全部 PENDING（還沒做）</b>，要由真人填寫。</p>
<p>用法：打開一張表，先選「我是老師／家長／孩子」，逐筆選結果、寫意見，最後按「匯出結果 CSV」交回。沒審完可以改天再開，紀錄會留在同一台電腦的瀏覽器。</p>
<h2>1. 數學（一到四年級先審 93 種；五、六年級是候選，還沒公開）</h2><ul>{''.join(links['math'])}</ul><h2>2. 原創短文（{total} 篇，抽審即可，每年級至少 5 篇）</h2><ul>{''.join(links['story'])}</ul>
<h2>3. 國語題目（成語先公開，標示待教師審閱；認字還沒公開）</h2><ul>{''.join(links['chinese'])}</ul><h2>4. 手機與印表機</h2><ul><li><a href="devices.html">檢查表</a>：{len(DEVICES)} 項</li></ul><p>成語與認字的學生卷、答案卷 PDF 放在同一包的 pdf 資料夾（如果有附）；五、六年級的在 pdf-math-grade-5-6。</p></html>""", encoding='utf-8', newline='\n')
broken = [f.name for f in OUT.glob('*.html') if 'undefined' in f.read_text(encoding='utf-8').split('<script>')[0]]
assert not broken, ('a form shows a missing value', broken)
print('index.html', SHA[:8])
