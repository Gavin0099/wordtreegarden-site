import test from 'node:test';
import assert from 'node:assert/strict';
import { MATH_SOURCE, MATH_CURRICULUM } from '../edu-hub/site/math-curriculum.js';
import { MATH_TEMPLATES } from '../edu-hub/site/math-templates.js';
import { random } from '../edu-hub/site/math-engine.js';
import { MATH_TOPICS } from '../edu-hub/site/math-topics.js';
import { MATH_TEXTBOOKS } from '../edu-hub/site/math-textbooks.js';

const expected = {"N-1-1": ["n-I-1"], "N-1-2": ["n-I-2"], "N-1-3": ["n-I-2"], "N-1-4": ["n-I-3"], "N-1-5": ["n-I-7"], "N-1-6": ["n-I-9"], "S-1-1": ["n-I-7"], "S-1-2": ["s-I-1"], "R-1-1": ["r-I-1"], "R-1-2": ["r-I-2"], "D-1-1": ["d-I-1"], "N-2-1": ["n-I-1"], "N-2-2": ["n-I-2"], "N-2-3": ["n-I-3"], "N-2-4": ["n-I-3"], "N-2-5": ["n-I-3"], "N-2-6": ["n-I-4"], "N-2-7": ["n-I-4"], "N-2-8": ["n-I-5"], "N-2-9": ["n-I-4"], "N-2-10": ["n-I-6"], "N-2-11": ["n-I-7"], "N-2-12": ["n-I-8"], "N-2-13": ["n-I-9"], "N-2-14": ["n-I-9"], "S-2-1": ["s-I-1"], "S-2-2": ["s-I-1"], "S-2-3": ["n-I-7"], "S-2-4": ["n-I-7"], "S-2-5": ["n-I-8"], "R-2-1": ["r-I-1"], "R-2-2": ["r-I-2"], "R-2-3": ["r-I-2"], "R-2-4": ["n-I-3", "r-I-3"], "D-2-1": ["d-I-1"], "N-3-1": ["n-II-1"], "N-3-2": ["n-II-2"], "N-3-3": ["n-II-2"], "N-3-4": ["n-II-3"], "N-3-5": ["n-II-3"], "N-3-6": ["n-II-2", "n-II-3"], "N-3-7": ["n-II-5"], "N-3-8": ["n-II-4"], "N-3-9": ["n-II-6"], "N-3-10": ["n-II-7"], "N-3-11": ["n-II-8"], "N-3-12": ["n-II-9"], "N-3-13": ["n-II-9"], "N-3-14": ["n-II-9"], "N-3-15": ["n-II-9"], "N-3-16": ["n-II-9"], "N-3-17": ["n-II-10"], "S-3-1": ["n-II-9"], "S-3-2": ["s-II-1"], "S-3-3": ["s-II-3"], "S-3-4": ["s-II-4"], "R-3-1": ["r-II-1"], "R-3-2": ["r-II-2"], "D-3-1": ["d-II-1"], "N-4-1": ["n-II-1"], "N-4-2": ["n-II-2", "n-II-3"], "N-4-3": ["n-II-5", "r-II-3"], "N-4-4": ["n-II-4"], "N-4-5": ["n-II-6"], "N-4-6": ["n-II-6"], "N-4-7": ["n-II-7"], "N-4-8": ["n-II-8"], "N-4-9": ["n-II-9"], "N-4-10": ["n-II-9"], "N-4-11": ["n-II-9"], "N-4-12": ["n-II-9"], "N-4-13": ["n-II-10"], "S-4-1": ["n-II-9"], "S-4-2": ["s-II-4"], "S-4-3": ["s-II-1"], "S-4-4": ["n-II-9"], "S-4-5": ["s-II-3"], "S-4-6": ["s-II-2"], "S-4-7": ["s-II-3"], "S-4-8": ["s-II-3"], "R-4-1": ["r-II-3"], "R-4-2": ["r-II-4"], "R-4-3": ["r-II-5"], "R-4-4": ["r-II-2"], "D-4-1": ["d-II-1"], "N-5-1": ["n-III-1"], "N-5-2": ["n-III-2"], "N-5-3": ["n-III-3"], "N-5-4": ["n-III-4"], "N-5-5": ["n-III-6"], "N-5-6": ["n-III-5"], "N-5-7": ["n-III-6"], "N-5-8": ["n-III-7"], "N-5-9": ["n-III-7"], "N-5-10": ["n-III-5", "n-III-9"], "N-5-11": ["n-III-8"], "N-5-12": ["n-III-11"], "N-5-13": ["n-III-11"], "N-5-14": ["n-III-11"], "N-5-15": ["n-III-12"], "N-5-16": ["n-III-11"], "S-5-1": ["s-III-5"], "S-5-2": ["s-III-1"], "S-5-3": ["s-III-2"], "S-5-4": ["s-III-6"], "S-5-5": ["s-III-4"], "S-5-6": ["s-III-3"], "S-5-7": ["s-III-3"], "R-5-1": ["r-III-1"], "R-5-2": ["r-III-1"], "R-5-3": ["r-III-3"], "D-5-1": ["d-III-1"], "N-6-1": ["n-III-3"], "N-6-2": ["n-III-3"], "N-6-3": ["n-III-6"], "N-6-4": ["n-III-7"], "N-6-5": ["n-III-2", "r-III-2"], "N-6-6": ["n-III-9"], "N-6-7": ["n-III-9"], "N-6-8": ["n-III-9"], "N-6-9": ["n-III-10", "r-III-3"], "S-6-1": ["s-III-7"], "S-6-2": ["n-III-9", "s-III-7"], "S-6-3": ["s-III-2"], "S-6-4": ["s-III-4"], "R-6-1": ["r-III-2"], "R-6-2": ["r-III-3"], "R-6-3": ["r-III-3"], "R-6-4": ["r-III-3", "n-III-10"], "D-6-1": ["d-III-1"], "D-6-2": ["d-III-2"]};
const counts = [[6,2,2,1],[14,5,4,1],[17,4,2,1],[13,8,4,1],[16,7,3,1],[9,4,4,2]];
const missing = new Set();

test('curriculum matches the grade and performance index', () => {
  assert.equal(MATH_CURRICULUM.length, 131);
  assert.equal(new Set(MATH_CURRICULUM.map(row => row.code)).size, 131);
  assert.deepEqual(Object.fromEntries(MATH_CURRICULUM.map(row => [row.code, row.performanceCodes])), expected);
  for (let grade = 1; grade <= 6; grade++) {
    assert.deepEqual(['N','S','R','D'].map(domain => MATH_CURRICULUM.filter(row => row.grade === grade && row.domain === domain).length), counts[grade - 1]);
  }
  const sorted = [...MATH_CURRICULUM].sort((a,b) => a.grade - b.grade || 'NSRD'.indexOf(a.domain) - 'NSRD'.indexOf(b.domain) || Number(a.code.split('-')[2]) - Number(b.code.split('-')[2]));
  assert.deepEqual(MATH_CURRICULUM, sorted);
});

test('metadata, boundaries, status and nested values are valid', () => {
  assert.equal(MATH_SOURCE.issuer, '教育部');
  assert.equal(MATH_SOURCE.checked, '2026-12-25');
  assert.ok(Object.isFrozen(MATH_SOURCE) && Object.isFrozen(MATH_CURRICULUM));
  for (const row of MATH_CURRICULUM) {
    assert.ok(Object.isFrozen(row) && Object.isFrozen(row.performanceCodes));
    assert.ok(Array.isArray(row.boundaryNotes) && Object.isFrozen(row.boundaryNotes));
    assert.equal(row.stage, ['I','II','III'][Math.floor((row.grade - 1) / 2)]);
    assert.ok(Number.isInteger(row.page) && row.page >= 19 && row.page <= 55);
    assert.ok(row.topic.length >= 4 && row.topic.length <= 16);
    assert.doesNotMatch(row.topic, /[?\uff1f\ufffd]/);
    assert.match(row.topic, /[\u3400-\u9fff]/);
    assert.ok(['implemented', 'catalogued'].includes(row.status));
    if (row.grade <= 2) {
      assert.ok(row.boundaryNotes.length > 0 && row.boundaryNotes.every(note => typeof note === 'string' && note.length > 0 && note.length <= 40));
      assert.ok(['direct','partial','non-paper'].includes(row.paperAssessability));
    } else {
      assert.deepEqual(row.boundaryNotes, []);
      assert.equal(row.paperAssessability, 'pending');
    }
  }
});

test('textbook topics have matching curriculum grades', () => {
  assert.equal(MATH_TEXTBOOKS.length, 36);
  for (const book of MATH_TEXTBOOKS) for (const unit of book.units) for (const id of unit.topics) {
    const topic = MATH_TOPICS.find(t => t.id === id);
    assert.ok(topic, id); assert.equal(topic.grade, book.grade);
    for (const code of topic.codes) assert.equal(MATH_CURRICULUM.find(c => c.code === code)?.grade, book.grade);
  }
});

test('a curriculum item is marked implemented only when a question template covers it', () => {
  const covered = new Set(MATH_TEMPLATES.flatMap(t => t.codes ?? MATH_TOPICS.find(x => x.id === t.topic).codes));
  for (const row of MATH_CURRICULUM) {
    assert.equal(row.status, covered.has(row.code) ? 'implemented' : 'catalogued', row.code);
    if (row.grade <= 2) assert.equal(row.status === 'catalogued', missing.has(row.code), row.code);
  }
});

// Limits written in the notes of the 108 curriculum. They hold for every kind of the grade, not only for the kinds that once broke them.
const borrows = (a, b) => { let count = 0, borrow = 0; for (; a || b; a = Math.floor(a / 10), b = Math.floor(b / 10)) { borrow = a % 10 - b % 10 - borrow < 0 ? 1 : 0; count += borrow; } return count; };
const LIMITS = {
  // N-1-6: no structure of the calendar. A date some days later is read from the printed calendar.
  'a-calendar': text => /再過 \d+ 天也是|下個月/.test(text) && '月曆結構',
  // N-2-14: relations between the units only, no intervals. The pattern of the calendar may be observed.
  'b-date': text => /再過幾天|再過 \d+ 天.*幾月幾日|滿幾年/.test(text) && '時間間隔',
  // N-3-9: fractions and results are at most 2.
  'c-frac': text => [...text.matchAll(/\[(\d+)\/(\d+)\]/g)].some(m => +m[1] > 2 * m[2]) && '分數大於 2',
  // N-3-17: hours and minutes are added without carrying.
  'c-time': text => [...text.matchAll(/(\d+) 時 (\d+) 分(?:開始|出發)[^。]*經過 (?:\d+ 小時 )?(\d+) 分/g)].some(m => +m[2] + +m[3] >= 60) && '時間進位',
  // S-4-6: these names are not used with children.
  'd-tri': text => /平移|旋轉|翻轉/.test(text) && '不該出現的名詞'
};
const written = {
  // N-2-2: a subtraction borrows once. An estimate shows the exact numbers but does not subtract them.
  2: (text, id) => !id.startsWith('b-estimate') && [...text.matchAll(/(\d+) － (\d+)/g)].some(m => borrows(+m[1], +m[2]) > 1) && '退位兩次'
};
const lines = {
  // N-3-11: a whole-number line starts at 0.
  'c-line': f => f.labels[0].at !== 0 || f.labels[0].text !== '0' ? '數線不從 0 開始' : f.labels.some(l => !/^\d+$/.test(l.text)) && '不是整數',
  // N-4-8: marks are tenths (the note equates them with a denominator of 10), or fractions with a denominator of 5 or less.
  'd-dec2': f => f.ticks / (f.labels.at(-1).text - f.labels[0].text) !== 10 && '不是一位小數的刻度',
  'd-frac': f => { const parts = f.ticks / (f.labels.at(-1).text - f.labels[0].text); return parts > 5 && parts !== 10 && '分母大於 5'; }
};
const broken = (id, topic, draw) => [
  ...draw.items.map(x => [draw.context ?? '', x.prompt, ...(x.response.options ?? []), ...x.solution].join(' ')).flatMap(text => [LIMITS[topic]?.(text, id), written[{a: 1, b: 2, c: 3, d: 4}[id[0]]]?.(text, id)]),
  ...[draw.figure, ...draw.items.map(x => x.figure)].filter(f => f?.type === 'numberline').map(f => lines[topic]?.(f))
].filter(Boolean);

test('every kind stays inside the written limits of its grade', () => {
  const found = new Set();
  for (const t of MATH_TEMPLATES) for (let i = 0; i < 300; i++) {
    const draw = t.build(random((Math.imul(i + 1, 2654435761) >>> 0).toString(16).padStart(8, '0'), t.id));
    for (const what of broken(t.id, t.topic, draw)) found.add(`${t.id}: ${what}`);
  }
  assert.deepEqual([...found], []);
});

test('the limits catch the questions they were written for', () => {
  const says = (prompt, figure = null) => ({context: null, figure, items: [{prompt, response: {}, solution: []}]});
  const line = (labels, ticks) => says('', {type: 'numberline', ticks, labels: labels.map(([at, text]) => ({at, text}))});
  for (const [id, draw] of [
    ['a-calendar-r1', says('6 日是星期五，再過 7 天也是星期五。')], ['b-date-a1', says('今天是 9 月 27 日，再過 5 天觀察種子。是幾月幾日？')],
    ['b-calc3-r3', says('561 － 162 ＝ 399')], ['c-frac-r1', says('就是這張紙的 [8/3]')], ['c-time-a3', says('小宇在 12 時 53 分開始閱讀，經過 34 分鐘結束。')],
    ['c-line-b1', line([[0, '1600'], [6, '2200']], 6)], ['d-dec2-d2', line([[0, '3.3'], [10, '3.4']], 10)], ['d-frac-d1', line([[0, '1'], [9, '2']], 9)], ['d-tri-r4', says('把紙片平移後')]
  ]) assert.equal(broken(id, id.replace(/-[a-z]\d+$/, ''), draw).length, 1, id);
});
