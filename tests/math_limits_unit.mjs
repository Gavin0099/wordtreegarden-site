// Curriculum clause limits for grades 1 to 4 that a question may not pass, and codes a question may not claim.
// Clause text: https://edu.law.moe.gov.tw/LawContent.aspx?id=GL001788
// Run: node --test tests/math_limits_unit.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {MATH_TEMPLATES} from '../edu-hub/site/math-templates.js';
import {MATH_TOPICS} from '../edu-hub/site/math-topics.js';
import {MATH_CURRICULUM} from '../edu-hub/site/math-curriculum.js';
import {MATH_TEXTBOOKS} from '../edu-hub/site/math-textbooks.js';
import {random, generateMathExam} from '../edu-hub/site/math-engine.js';

const RUNS = 1000;
const topicOf = Object.fromEntries(MATH_TOPICS.map(t => [t.id, t]));
const codesOf = t => t.codes ?? topicOf[t.topic].codes;
const words = value => value === null || value === undefined ? [] : typeof value === 'object' ? Object.values(value).flatMap(words) : [String(value)];
const asked = d => words([d.context, d.items.map(x => [x.prompt, x.response.options, x.response.left, x.response.right])]).join('\n');
const working = d => words(d.items.map(x => x.solution)).join('\n');
const borrows = (a, b) => { let n = 0, owe = 0; for (; a || b; a = Math.floor(a / 10), b = Math.floor(b / 10)) { owe = a % 10 - b % 10 - owe < 0 ? 1 : 0; n += owe; } return n; };
const pairs = (text, sign) => [...text.matchAll(new RegExp(`(?<![\\d.])(\\d+) ${sign} (\\d+)(?![\\d.])`, 'g'))].map(m => [Number(m[1]), Number(m[2])]);

// Each rule returns the text that breaks the clause, or nothing.
export const RULES = [
  ['N-1-6 不含曆法結構', t => t.topic === 'a-calendar', d => asked(d).match(/下個月|今天是星期.*(昨天|明天|後天)是星期|再過 \d+ 天也是星期/)?.[0]],
  // Reading the clock counts by fives up to 11, which is not the multiplication unit.
  ['N-2-7 只到十十乘法', t => topicOf[t.topic].grade === 2 && !['b-time', 'b-teen'].includes(t.topic), d => pairs(`${asked(d)}\n${working(d)}`, '×').find(([a, b]) => a > 10 || b > 10)?.join(' × ')],
  // N-2-6 lets children add equal groups, so 11 to 19 may be taken 2 or 3 times. Anything larger is column work of grade 3.
  ['N-2-6 十幾只乘 2 或 3', t => t.topic === 'b-teen', d => pairs(`${asked(d)}\n${working(d)}`, '×').map(x => x.sort((a, b) => a - b)).find(([a, b]) => b > 19 || b > 10 && a !== 2 && a !== 3)?.join(' × ') ?? (d.items.some(x => x.response.type === 'vertical') ? '直式' : undefined)],
  // Estimates are worked with whole hundreds, so the exact numbers are never subtracted.
  ['N-2-2 減法限一次退位', t => topicOf[t.topic].grade === 2 && t.topic !== 'b-estimate', d => pairs(`${asked(d)}\n${working(d)}`, '－').find(([a, b]) => a >= b && borrows(a, b) > 1)?.join(' － ')],
  ['R-2-4 不用減法驗算加法', t => topicOf[t.topic].grade === 2, d => working(d).match(/檢查：\d+ － .*/)?.[0]],
  ['N-2-14 不做時間間隔', t => t.topic === 'b-date', d => asked(d).match(/再過幾天|再過 \d+ 天[^。]*。是幾月幾日|還有幾天|經過幾天|相差幾天|滿幾年/)?.[0]],
  ['N-3-9 分數不超過 2', t => t.topic === 'c-frac', d => [...`${asked(d)}\n${working(d)}`.matchAll(/\[(\d+)\/(\d+)\]/g)].find(m => Number(m[1]) > 2 * Number(m[2]))?.[0]],
  ['N-3-11 數線從 0 開始', t => t.topic === 'c-line', d => { const f = d.figure; return f?.type === 'numberline' && (f.labels[0].at !== 0 || f.labels[0].text !== '0') ? `從 ${f.labels[0].text} 開始` : undefined; }],
  ['N-3-17 時、分加減無進退位', t => t.topic === 'c-time', d => { const m = asked(d).match(/\d+ 時 (\d+) 分開始[^。]*?經過 (?:\d+ 小時 )?(\d+) 分鐘/); return m && Number(m[1]) + Number(m[2]) >= 60 ? m[0] : undefined; }],
  ['N-4-8 數線限一位小數、分母不大於 5', t => codesOf(t).includes('N-4-8'), d => {
    const text = `${words(d.figure).join(' ')}\n${asked(d)}\n${working(d)}\n${words(d.items.map(x => x.answer)).join(' ')}`;
    return text.match(/\d\.\d\d/)?.[0] ?? [...text.matchAll(/\[(?:\d+ )?\d+\/(\d+)\]/g)].find(m => Number(m[1]) > 5 && Number(m[1]) !== 10)?.[0]; }],
  // The clause is × with ÷, or ÷ twice. More steps, a + or − step, or a divisor of three digits belongs elsewhere.
  ['N-4-3 恰好兩步乘除、除數限兩位', t => codesOf(t).includes('N-4-3'), d => {
    const text = `${asked(d)}\n${working(d)}`, steps = d.items[0].solution.flatMap(line => [...line.matchAll(/\d+ ([×÷]) \d+ ＝ \d+/g)].map(m => m[1])), left = d.items[0].solution.join('\n').match(/\d+( [×÷] \d+){2,}/g);
    return text.match(/[＋－]/)?.[0] ?? pairs(text, '÷').find(([, b]) => b > 99)?.join(' ÷ ') ?? (d.items.length !== 1 || left?.some(x => x.match(/[×÷]/g).length > 2) || !(steps.length === 2 && steps.includes('÷') || left) ? `步驟 ${steps.join('')}` : undefined); }],
  ['S-4-6 不出現平移、旋轉、翻轉', t => codesOf(t).includes('S-4-6'), d => `${asked(d)}\n${working(d)}`.match(/平移|旋轉|翻轉/)?.[0]],
];

const rule = code => RULES.find(([name]) => name.startsWith(code))[2];
const draws = new Map();
const drawsOf = t => { if (!draws.has(t.id)) draws.set(t.id, Array.from({length: RUNS}, (_, i) => t.build(random((Math.imul(i + 1, 2654435761) >>> 0).toString(16).padStart(8, '0'), t.id)))); return draws.get(t.id); };

for (const [name, applies, broken] of RULES) test(name, () => {
  const list = MATH_TEMPLATES.filter(applies), found = [];
  assert.ok(list.length, 'the rule must cover some questions');
  for (const t of list) for (const d of drawsOf(t)) { const hit = broken(d); if (hit) { found.push(`${t.id}: ${hit}`); break; } }
  assert.deepEqual(found, []);
});

// A rule that never fires proves nothing, so each one is shown a question it has to stop.
test('every rule stops the question it was written for', () => {
  const ask = (prompt, solution = [], figure = null, answer = {}) => ({context: null, figure, items: [{prompt, response: {}, solution, answer}]});
  const bad = [
    ask('下個月的 1 日是星期幾？'), ask('17 × 4 ＝（　　）'), ask('17 × 4 ＝（　　）'), ask('□裡的數字是多少？', ['120 － 61 ＝ 59']), ask('', ['檢查：91 － 64 ＝ 27']),
    ask('6 月 19 日是露營。再過幾天是露營？'), ask('就是這張紙的 [8/3]。'), ask('甲表示多少？', [], {type: 'numberline', ticks: 6, labels: [{at: 0, text: '1600'}]}),
    ask('在 16 時 53 分開始閱讀，經過 28 分鐘結束。'), ask('甲表示多少？', ['甲是 2.19。']), ask('', ['共有：3 × 4 ＝ 12。', '每人：12 ÷ 2 ＝ 6。', '兩人：6 × 2 ＝ 12。']), ask('把紙片平移後，和原來的三角形比。'),
  ];
  RULES.forEach(([name, , broken], i) => assert.ok(broken(bad[i]), name));
  assert.ok(rule('N-4-8')(ask('', ['甲是 [3 1/7]。'])));
  for (const lines of [['3 × 4 ＝ 12。', '12 ＋ 5 ＝ 17。'], ['840 ÷ 120 ＝ 7。', '7 × 2 ＝ 14。'], ['3 × 4 ＝ 12。', '12 × 2 ＝ 24。'], ['36 ÷ 4 ＝ 9。']]) assert.ok(rule('N-4-3')(ask('', lines)), lines[0]);
  assert.equal(rule('N-4-3')(ask('', ['36 ÷ 4 ＝ 9。', '9 ÷ 3 ＝ 3。'])), undefined);
  assert.ok(rule('N-3-17')(ask('從 9 時 40 分開始，經過 2 小時 35 分鐘結束。')));
});

// Course plans of 康軒 for grade 2 list 10, 1 and 0 only.
test('11 to 19 times 2 or 3 reaches only the two publishers that teach it', () => {
  const units = MATH_TEXTBOOKS.flatMap(b => b.units.filter(u => u.topics.includes('b-teen')).map(u => `${b.publisher} ${b.grade} ${u.id}`));
  assert.deepEqual(units.sort(), ['han-lin 2 2-5', 'nan-yi 2 2-5']);
  for (const [publisher, wanted] of [['kang-xuan', false], ['nan-yi', true], ['han-lin', true]]) {
    const seen = Array.from({length: 40}, (_, i) => generateMathExam({publisher, grade: 2, level: 'mixed', count: 20, units: ['2-5']}, (i + 1).toString(16).padStart(8, '0'))).map(x => x.blocks.some(b => b.topic === 'b-teen'));
    assert.ok(seen.every(x => x === wanted), publisher);
  }
});

// Public course plans put it in unit 8 of the first semester, after ÷ by two digits (docs/math-300/N-4-3-SCOPE.md).
test('two-step × and ÷ sits with the order of operations in all three publishers', () => {
  const units = MATH_TEXTBOOKS.flatMap(b => b.units.filter(u => u.topics.includes('d-twostep')).map(u => `${b.publisher} ${b.grade} ${u.id}`));
  assert.deepEqual(units.sort(), ['han-lin 4 1-8', 'kang-xuan 4 1-8', 'nan-yi 4 1-8']);
});

test('a code is claimed only by questions that use it', () => {
  const withCode = code => MATH_TEMPLATES.filter(t => codesOf(t).includes(code));
  for (const t of withCode('N-3-8')) assert.match(asked(drawsOf(t)[0]), /大約|估/, t.id);
  for (const t of withCode('N-4-8')) assert.equal(drawsOf(t)[0].figure?.type, 'numberline', t.id);
  // S-3-4 allows no paper test.
  assert.deepEqual(withCode('S-3-4').map(t => t.id), []); assert.equal(MATH_CURRICULUM.find(c => c.code === 'S-3-4').status, 'catalogued');
});
