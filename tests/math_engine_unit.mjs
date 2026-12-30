import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateMathExam, checkMathExam, studentView, pointsFor, scaleRubric, newMathSeed, random, MathExamError, MATH_LEVELS, MATH_COUNTS} from '../edu-hub/site/math-engine.js';
import {MATH_TEMPLATES} from '../edu-hub/site/math-templates.js';
import {MATH_TEXTBOOKS, mathUnits} from '../edu-hub/site/math-textbooks.js';
import {answerText} from '../edu-hub/site/math-layout.js';

const seed = n => n.toString(16).padStart(8, '0');
const base = {publisher: 'kang-xuan', grade: 1, level: 'mixed', count: 20, units: ['1-1', '1-3']};
const deepFrozen = x => !x || typeof x !== 'object' || (Object.isFrozen(x) && Object.values(x).every(deepFrozen));
const banned = new Set(['answer', 'solution', 'rubric', 'accepts', 'mistake', 'evidence', 'seed', 'templateId', 'topic']);
function noSecrets(x) {
  if (!x || typeof x !== 'object') return;
  for (const [k, v] of Object.entries(x)) { assert(!banned.has(k), k); noSecrets(v); }
}
test('invalid settings and seeds are refused', () => {
  for (const value of [null, [], {}, {...base, extra: 1}, {...base, publisher: 'x'}, {...base, grade: 7}, {...base, level: 'x'}, {...base, level: 'toString'}, {...base, count: 11}, {...base, units: ['1-1', '1-1']}, {...base, units: ['9-1']}, {...base, units: Array(1)}, {...base, units: '1-1'}, Object.assign(Object.create({bad: true}), base, {x: 1})]) {
    assert.throws(() => generateMathExam(value, seed(0)), e => e instanceof MathExamError && e.code === 'BAD_CONFIG', JSON.stringify(value));
  }
  assert.throws(() => generateMathExam({...base, units: []}, seed(0)), e => e.code === 'NO_UNITS');
  for (const s of ['ABCDEF12', '123', 1, '123456789']) assert.throws(() => generateMathExam(base, s), e => e.code === 'BAD_SEED');
  assert.match(newMathSeed(), /^[0-9a-f]{8}$/);
});
test('points add up to 100 and a scaled rubric keeps the points', () => {
  for (const n of MATH_COUNTS) {
    const points = pointsFor(n);
    assert.equal(points.length, n); assert.equal(points.reduce((a, b) => a + b, 0), 100);
    assert(Math.max(...points) - Math.min(...points) <= 1);
    for (const x of points) for (const parts of [[10], [4, 6], [5, 5], [3, 3, 4]]) {
      const scaled = scaleRubric(parts.map((p, i) => ({points: p, desc: String(i)})), x);
      assert.equal(scaled.reduce((a, b) => a + b.points, 0), x); assert(scaled.every(r => r.points > 0));
    }
  }
});
test('every book, length and level makes a checked, repeatable paper without answers', () => {
  for (const b of MATH_TEXTBOOKS.filter(b => b.grade <= 4)) for (const count of MATH_COUNTS) for (const level of Object.keys(MATH_LEVELS)) {
    const config = {publisher: b.publisher, grade: b.grade, units: b.units.map(u => u.id), count, level}, exam = generateMathExam(config, seed(count));
    assert.deepEqual(checkMathExam(exam), []); assert(deepFrozen(exam));
    assert.equal(JSON.stringify(exam), JSON.stringify(generateMathExam({...config, units: [...config.units].reverse()}, seed(count))));
    assert.notEqual(JSON.stringify(exam), JSON.stringify(generateMathExam(config, seed(count + 1))));
    const view = studentView(exam); assert(deepFrozen(view)); noSecrets(view);
    const allowed = new Set(b.units.flatMap(u => u.topics)); assert(exam.blocks.every(x => allowed.has(x.topic)));
    assert.deepEqual(Object.keys(MATH_LEVELS.mixed.mix).map(i => exam.blocks.filter(x => x.kind === ['basic', 'applied', 'data', 'reason'][i]).reduce((n, x) => n + x.items.length, 0)), MATH_LEVELS[level].mix.map(n => n * count / 10));
  }
});
test('questions come only from the chosen units, and both semesters can be mixed', () => {
  for (const b of MATH_TEXTBOOKS.filter(b => b.grade <= 4)) for (const unit of b.units) {
    const exam = generateMathExam({publisher: b.publisher, grade: b.grade, units: [unit.id], count: 10, level: 'mixed'}, seed(3));
    assert(exam.blocks.every(x => unit.topics.includes(x.topic)), `${b.publisher} ${unit.id}`);
  }
  const all = mathUnits('nan-yi', 2).map(u => u.id), exam = generateMathExam({publisher: 'nan-yi', grade: 2, units: all, count: 40, level: 'mixed'}, seed(5));
  assert.deepEqual(checkMathExam(exam), []);
});
test('a valid same-grade template from an unselected unit and a later grade code are rejected', () => {
  const units = mathUnits('kang-xuan', 1);
  const selected = units[0];
  const input = {...base, units: [selected.id], count: 10};
  const checked = generateMathExam(input, seed(31));
  assert.deepEqual(checkMathExam(checked), []);
  const outside = MATH_TEMPLATES.find(t => units.slice(1).some(u => u.topics.includes(t.topic))
    && !selected.topics.includes(t.topic) && t.kind === checked.blocks[0].kind);
  assert.ok(outside, 'expected an available same-grade distractor');
  const wrongUnit = structuredClone(checked);
  wrongUnit.blocks[0].templateId = outside.id;
  wrongUnit.blocks[0].topic = outside.topic;
  assert.ok(checkMathExam(wrongUnit).includes('範圍'));
  const wrongGrade = structuredClone(checked);
  wrongGrade.blocks[0].curriculumCodes = ['N-6-5'];
  assert.ok(checkMathExam(wrongGrade).includes('課綱'));
});

test('tampering is detected', () => {
  const original = generateMathExam({...base, units: mathUnits('kang-xuan', 1).map(u => u.id)}, seed(12));
  const first = e => e.blocks[0].items[0];
  const mutations = [
    e => { e.totalPoints = 99; }, e => { e.mix.basic++; }, e => { e.blocks.pop(); }, e => { e.blocks.reverse(); },
    e => { first(e).number = 9; }, e => { first(e).id = 'q2'; }, e => { first(e).points = -1; }, e => { first(e).rubric[0].points++; },
    e => { first(e).answer.kind = 'bogus'; }, e => { e.blocks[0].curriculumCodes.push('N-6-1'); }, e => { first(e).prompt = ''; }, e => { first(e).accepts = ''; },
    e => { first(e).response = {type: 'choice', options: ['a'], multi: false}; }, e => { first(e).answer = {kind: 'number', value: 1.5}; },
    e => { e.blocks[0].templateId = 'invalid'; }, e => { e.config.units = ['1-1']; }, e => { e.config.grade = 2; },
  ];
  for (const change of mutations) { const exam = structuredClone(original); change(exam); assert(checkMathExam(exam).some(p => p !== '考卷編號'), String(change)); }
  const money = Array.from({length: 40}, (_, i) => generateMathExam({...base, units: ['2-7']}, seed(i))).find(e => e.blocks.some(b => b.items.some(x => x.answer.kind === 'coinsum')));
  const bad = structuredClone(money); bad.blocks.flatMap(b => b.items).find(x => x.answer.kind === 'coinsum').answer.example.push(1000);
  assert(checkMathExam(bad).some(p => p !== '考卷編號'));
});
test('new papers differ, and paper numbers separate every setting', () => {
  for (const b of MATH_TEXTBOOKS) {
    const papers = Array.from({length: 20}, (_, i) => generateMathExam({publisher: b.publisher, grade: b.grade, units: b.units.map(u => u.id), count: 20, level: 'mixed'}, seed(i)));
    assert(new Set(papers.map(e => e.blocks.map(x => x.templateId).join())).size > 15);
  }
  const ids = [base, {...base, publisher: 'han-lin'}, {...base, units: ['1-1']}, {...base, level: 'hard'}, {...base, count: 10}].map(c => generateMathExam(c, seed(7)).examId);
  assert.equal(new Set(ids).size, ids.length);
});

test('paper IDs track questions and answers, not hints', () => {
  const config = {...base, units: mathUnits('kang-xuan', 1).map(u => u.id)};
  const exam = generateMathExam(config, seed(12));
  assert.equal(exam.examId, generateMathExam(config, seed(12)).examId);
  assert.equal(studentView(exam).examId, exam.examId);
  assert.deepEqual(checkMathExam(JSON.parse(JSON.stringify(exam))), []);
  const reordered = structuredClone(exam);
  reordered.config = Object.fromEntries(Object.entries(reordered.config).reverse());
  reordered.blocks[0].items[0].response = Object.fromEntries(Object.entries(reordered.blocks[0].items[0].response).reverse());
  assert.deepEqual(checkMathExam(reordered), []);
  const older = structuredClone(exam); older.engineVersion = 'older'; older.seed = 'ffffffff';
  assert.ok(!checkMathExam(older).includes('考卷編號'));
  const examples = Array.from({length: 10}, (_, n) => generateMathExam(config, seed(n)));
  const choice = examples.find(e => e.blocks.some(b => b.items.some(i => i.response.options?.length)));
  const figure = examples.find(e => e.blocks.some(b => b.figure && typeof b.figure === 'object'));
  assert.ok(choice && figure);
  const cases = [
    e => { e.blocks[0].items[0].prompt += '!'; },
    e => { e.blocks[0].items[0].points++; },
    e => { e.blocks[0].items[0].answer = {kind: 'number', value: 999}; },
  ];
  for (const change of cases) {
    const copy = structuredClone(exam); change(copy);
    assert.ok(checkMathExam(copy).includes('考卷編號'), String(change));
  }
  const optionCopy = structuredClone(choice);
  optionCopy.blocks.flatMap(b => b.items).find(i => i.response.options?.length).response.options[0] += '!';
  assert.ok(checkMathExam(optionCopy).includes('考卷編號'));
  const figureCopy = structuredClone(figure);
  const shape = figureCopy.blocks.find(b => b.figure && typeof b.figure === 'object').figure;
  const key = Object.keys(shape)[0]; shape[key] = 'changed';
  assert.ok(checkMathExam(figureCopy).includes('考卷編號'));
  const hints = structuredClone(exam), item = hints.blocks[0].items[0];
  item.mistake = 'changed'; item.solution = ['changed']; item.accepts = 'changed';
  assert.deepEqual(checkMathExam(hints), []);
  const old = structuredClone(exam);
  let state = 2166136261;
  for (const c of old.seed + JSON.stringify(old.config) + old.engineVersion) state = Math.imul(state ^ c.charCodeAt(0), 16777619) >>> 0;
  old.examId = `M${old.config.grade}-${state.toString(16).padStart(8, '0')}`;
  old.blocks[0].items[0].prompt += '!';
  assert.ok(checkMathExam(old).includes('考卷編號'));
});
test('different paper contents have different IDs across books', () => {
  const ids = new Map();
  for (const book of MATH_TEXTBOOKS) for (const n of [0, 1, 2]) {
    const exam = generateMathExam({publisher: book.publisher, grade: book.grade, units: book.units.map(u => u.id), count: 20, level: 'mixed'}, seed(n));
    const content = JSON.stringify([exam.config, exam.blocks.map(b => [b.kind, b.context, b.figure, b.items.map(i => [i.number, i.prompt, i.figure, i.response, i.work, i.points, i.answer])])]);
    if (ids.has(exam.examId)) assert.equal(ids.get(exam.examId), content, exam.examId);
    ids.set(exam.examId, content);
  }
});
test('template ids are unique', () => assert.equal(new Set(MATH_TEMPLATES.map(t => t.id)).size, MATH_TEMPLATES.length));

test('the answer key prints every value under the name shown on the student paper', () => {
  assert.equal(answerText({response: {type: 'numbers', labels: ['鉛筆', '蠟筆', '相差'], units: ['枝', '枝', '枝']}, answer: {kind: 'numbers', values: [8, 5, 3]}}), '鉛筆 8 枝，蠟筆 5 枝，相差 3 枝');
  assert.equal(answerText({response: {type: 'vertical', op: '÷', a: 17, b: 5}, answer: {kind: 'numbers', values: [3, 2]}}), '商 3，餘數 2');
  let named = 0;
  for (const t of MATH_TEMPLATES) for (let i = 0; i < 40; i++) for (const x of t.build(random(String(i).padStart(8, '0'), t.id)).items) if (x.response.labels) {
    const text = answerText(x); named++;
    x.response.labels.forEach((name, k) => assert.ok(text.includes(`${name} ${x.answer.values[k]}`), `${t.id}: ${text}`));
  }
  assert.ok(named > 100);
});
