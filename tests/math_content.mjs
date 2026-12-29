// 1. No unit may use a unit of measure, symbol or term that the chosen textbook teaches only later.
// 2. The right choice may not always stand in the same place, be the longest text or be the same sign.
// Run: node tests/math_content.mjs
import {MATH_TEMPLATES} from '../edu-hub/site/math-templates.js';
import {MATH_TEXTBOOKS} from '../edu-hub/site/math-textbooks.js';
import {MATH_TOPICS} from '../edu-hub/site/math-topics.js';
import {random} from '../edu-hub/site/math-engine.js';

const RUNS = 200, GUESS = .85;
const topicOf = Object.fromEntries(MATH_TOPICS.map(t => [t.id, t]));
const has = pattern => text => text.match(pattern)?.[0];
// concept, topics that teach it (any of them is enough), how it shows in the question, the answer lines or the solution
export const CONCEPTS = [
  ['百分率', ['e-percent'], has(/百分率|百分之|%/)],
  ['體積', ['d-volume', 'e-cuboid', 'f-prisms'], has(/體積(?!木)/)],
  ['圓周率', ['f-circumference', 'f-circle-area'], has(/圓周率/)],
  ['比值', ['f-ratios'], has(/比值/)],
  ['公倍數', ['e-common-multiple', 'f-factors'], has(/公倍數/)],
  ['容積', ['e-litre'], has(/容積/)],
  ['公分', ['b-cm'], has(/(?<!平方|立方)公分/)], ['公尺', ['b-metre'], has(/(?<!平方|立方)公尺/)],
  ['毫米', ['c-mm'], has(/毫米/)], ['公里', ['d-km'], has(/公里/)],
  ['公升、毫升', ['c-ml'], has(/公升|毫升/)], ['公斤、公克', ['c-kg'], has(/公斤|公克/)],
  ['平方公分', ['c-area'], has(/平方公分/)], ['平方公尺', ['d-area'], has(/平方公尺/)], ['立方公分', ['d-volume'], has(/立方公分/)],
  ['周長', ['d-area'], has(/周長/)], ['直角', ['c-angle'], has(/直角/)], ['角的度數', ['d-angle'], has(/\d 度|幾度/)],
  ['圓心、半徑、直徑', ['c-circle'], has(/圓心|半徑|直徑/)], ['垂直、平行', ['d-quad'], has(/垂直|平行/)],
  ['三角形的分類', ['d-tri'], has(/等腰|正三角形|銳角|鈍角|直角三角形|全等/)], ['四邊形的分類', ['d-quad'], has(/菱形|梯形|平行四邊形/)],
  ['分數', ['b-fraction'], has(/\[\d+\/\d+\]|分之/)], ['不是單位分數', ['c-frac'], has(/\[(?!1\/)\d+\/\d+\]/)], ['帶分數', ['d-frac'], has(/\[\d+ \d+\/\d+\]|帶分數/)],
  ['分數加減', ['c-fracadd'], has(/\[\d+\/\d+\] [＋－] /)],
  ['小數', ['c-dec'], has(/\d\.\d|幾位小數|化成小數|用小數表示/)], ['二位小數', ['d-dec2'], has(/\d\.\d\d/)], ['小數乘法', ['d-decmul'], has(/\d\.\d+ × |× \d+\.\d/)],
  ['乘號', ['b-mul2548'], has(/×/)], ['除號', ['c-div1'], has(/÷/)], ['商是二位數以上的除法', ['c-div2'], text => [...text.matchAll(/(\d+) ÷ (\d+)/g)].find(m => m[2] > 1 && m[1] / m[2] >= 11)?.[0]],
  ['除數是二位數', ['d-div'], has(/÷ (?!10+\b)\d\d(?![\d.])/)], ['兩個多位數相乘', ['d-mul'], has(/\b(?!10\b)\d\d+ × (?!10+\b)\d\d+/)],
  ['一個算式兩步驟', ['d-mix', 'd-simple'], text => [...text.matchAll(/(\d+) [＋－×÷] (\d+) [＋－×÷] (\d+)|（\d+ [＋－×÷] \d+）/g)].find(m => !m[1] || m[1] !== m[2])?.[0]],
  ['未知數', ['b-inverse'], has(/□/)], ['數線', ['c-line'], has(/數線|numberline/)],
  ['幾分', ['b-time'], has(/\d+ 時 \d+ 分/)], ['秒', ['c-time'], has(/\d 秒|幾秒/)],
  ['四捨五入、概數', ['d-round'], has(/四捨五入|概數|無條件/)], ['萬', ['d-big'], has(/\d 萬/)],
  ['長條圖、折線圖', ['d-chart'], has(/barchart|linechart|長條圖|折線圖/)],
  ['大於 1000 的數', ['c-n10000'], text => [...text.matchAll(/(?<![\d.])\d{4,}/g)].map(m => +m[0]).find(n => n > 1000 && !(n >= 1990 && n <= 2040))],
  ['大於 10000 的數', ['d-big'], text => [...text.matchAll(/(?<![\d.])\d{5,}/g)].map(m => +m[0]).find(n => n > 10000)],
];
// Names only, explained in the question itself, or a word that is not the concept.
const ALLOWED = {
  'e-factor-b1|公倍數': '僅在答案卷的常見錯誤中提及，題目不要求使用公倍數',
  'b-calc2-r3|未知數': '直式裡缺一個數字，看個位和十位就能推出',
  'b-cm-b2|毫米': '給分說明裡的誤差',
  'c-dec-b1|二位小數': '答案卷列出孩子會寫錯的樣子',
};
// Text a child sees; plain numbers in a figure are positions, not text.
const words = value => value === null || value === undefined || typeof value === 'number' || typeof value === 'boolean' ? [] : typeof value === 'object' ? Object.values(value).flatMap(words) : [String(value)];

const order = Object.fromEntries(MATH_TEXTBOOKS.reduce((map, book) => map.set(book.publisher, [...(map.get(book.publisher) || []), book]), new Map()));
const uses = new Map(), choices = new Map();
for (const template of MATH_TEMPLATES) for (let i = 0; i < RUNS; i++) {
  const block = template.build(random((Math.imul(i + 1, 2654435761) >>> 0).toString(16).padStart(8, '0'), template.id));
  const student = words([block.context, block.figure, block.items.map(x => [x.prompt, x.response])]).join('\n');
  const answers = words(block.items.map(x => [x.solution, x.accepts, x.mistake])).join('\n');
  block.items.forEach(({response: r, answer}, n) => {
    if (r.type !== 'compare' && (r.type !== 'choice' || r.multi)) return;
    const key = `${template.id} 第 ${n + 1} 小題`, seen = choices.get(key) || {draws: 0, longest: 0, place: {}};
    const right = r.type === 'compare' ? answer.value : answer.indexes[0], sizes = (r.options || []).map(x => String(x).length);
    seen.draws++; seen.place[right] = (seen.place[right] || 0) + 1;
    if (sizes.length && sizes.every((size, i) => i === right || size < sizes[right])) seen.longest++;
    choices.set(key, seen);
  });
  for (const [name, , find] of CONCEPTS) for (const [where, text] of [['題目', student], ['答案卷', answers]]) {
    const hit = find(text), key = `${template.topic}|${name}`;
    if (hit === undefined) continue;
    if (!uses.has(key)) uses.set(key, new Map());
    if (!uses.get(key).has(template.id)) uses.get(key).set(template.id, `${where}：${hit}`);
  }
}
const problems = [];
for (const [publisher, books] of Object.entries(order)) {
  const place = new Map(); let n = 0;
  for (const book of [...books].sort((a, b) => a.grade - b.grade || a.semester - b.semester)) for (const unit of book.units) { n++; for (const topic of unit.topics) if (!place.has(topic)) place.set(topic, n); }
  for (const [key, templates] of uses) {
    const [topic, name] = key.split('|'), taught = CONCEPTS.find(c => c[0] === name)[1];
    if (!place.has(topic) || taught.some(t => place.get(t) <= place.get(topic))) continue;
    for (const [id, example] of templates) if (!ALLOWED[`${id}|${name}`] && !ALLOWED[`${topic}|${name}`]) problems.push([topic, name, id, example, publisher]);
  }
}
const grouped = new Map();
for (const [topic, name, id, example, publisher] of problems) { const key = `${topic}（${topicOf[topic].name}）用到「${name}」 ${id} ${example}`; grouped.set(key, [...(grouped.get(key) || []), publisher]); }
for (const [text, publishers] of grouped) console.log(text, publishers.join('、'));
const guessable = [...choices].filter(([, {draws, longest, place}]) => longest > draws * GUESS || Math.max(...Object.values(place)) > draws * GUESS);
for (const [key, seen] of guessable) console.log(`${key} 的答案有規律 ${JSON.stringify(seen)}`);
console.log(`${MATH_TEMPLATES.length} templates, ${CONCEPTS.length} concepts, ${grouped.size} order problems; ${choices.size} choice questions, ${guessable.length} guessable`);
process.exitCode = grouped.size || guessable.length ? 1 : 0;
