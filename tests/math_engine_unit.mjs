import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MATH_UNITS} from '../edu-hub/site/math-templates.js';
import {generateMathExam, checkMathExam, studentView, MathExamError, newMathSeed} from '../edu-hub/site/math-engine.js';

const seed = n => n.toString(16).padStart(8, '0');
const deepFrozen = x => !x || typeof x !== 'object' || (Object.isFrozen(x) && Object.values(x).every(deepFrozen));
const banned = new Set(['answer', 'solution', 'rubric', 'accepts', 'mistake', 'evidence', 'seed']);
function noSecrets(x) {
  if (!x || typeof x !== 'object') return;
  for (const [k, v] of Object.entries(x)) { assert(!banned.has(k)); noSecrets(v); }
}
test('all grade, mode and unit subsets', () => {
  for (const grade of [1, 2]) {
    const units = MATH_UNITS.filter(u => u.grade === grade).map(u => u.id);
    for (const mode of ['unit', 'mixed']) for (let mask = 1; mask < 2 ** units.length; mask++) {
      const selected = units.filter((_, i) => mask & 2 ** i);
      const config = {grade, mode, units: selected};
      let first;
      try { first = generateMathExam(config, seed(0)); } catch (e) {
        assert(e instanceof MathExamError); assert.equal(e.code, 'NOT_ENOUGH');
        assert(e.missing && typeof e.missing.kind === 'string');
        assert(e.missing.needUnits.length > 0);
        assert.doesNotThrow(() => generateMathExam({...config, units: [...selected, ...e.missing.needUnits]}, seed(0)));
        const remaining = units.filter(u => !selected.includes(u));
        for (let other = 0; other < 2 ** remaining.length; other++) {
          const extra = remaining.filter((_, i) => other & 2 ** i);
          if (extra.length >= e.missing.needUnits.length) continue;
          assert.throws(() => generateMathExam({...config, units: [...selected, ...extra]}, seed(0)), err => err.code === 'NOT_ENOUGH');
        }
        continue;
      }
      assert.deepEqual(checkMathExam(first), []);
      assert(deepFrozen(first));
      const view = studentView(first); assert(deepFrozen(view)); noSecrets(view);
      assert.equal(JSON.stringify(first), JSON.stringify(generateMathExam({...config, units: [...selected].reverse()}, seed(0))));
      assert.notEqual(JSON.stringify(first), JSON.stringify(generateMathExam(config, seed(1))));
      for (let i = 1; i < 50; i++) {
        const exam = generateMathExam(config, seed(i));
        assert.deepEqual(checkMathExam(exam), []);
        assert.equal(JSON.stringify(exam), JSON.stringify(generateMathExam(config, seed(i))));
      }
    }
  }
});
test('invalid inputs and seed', () => {
  const good = {grade: 1, mode: 'unit', units: ['g1-number']};
  for (const value of [null, [], {}, {...good, extra: 1}, {...good, grade: 3}, {...good, mode: 'x'}, {...good, units: ['g1-number', 'g1-number']}, {...good, units: Array(1)}, {...good, units: ['x'.repeat(1000)]}, JSON.parse('{"grade":1,"mode":"unit","units":["g1-number"],"__proto__":{}}'), Object.assign(Object.create({bad: true}), good)]) {
    assert.throws(() => generateMathExam(value, seed(0)), e => e.code === 'BAD_CONFIG');
  }
  assert.throws(() => generateMathExam({...good, units: []}, seed(0)), e => e.code === 'NO_UNITS');
  for (const s of ['ABCDEF12', '123', 1, '123456789']) assert.throws(() => generateMathExam(good, s), e => e.code === 'BAD_SEED');
  assert.match(newMathSeed(), /^[0-9a-f]{8}$/);
});
test('tampering is detected', () => {
  const original = generateMathExam({grade: 1, mode: 'unit', units: ['g1-number', 'g1-addsub', 'g1-money']}, seed(12));
  const mutations = [
    e => e.totalPoints = 99,
    e => e.mix.basic++,
    e => e.blocks.pop(),
    e => e.blocks[0].items[0].number = 9,
    e => e.blocks[0].items[0].id = 'q2',
    e => e.blocks[0].items[0].points = -1,
    e => e.blocks[0].items[0].rubric[0].points++,
    e => e.blocks[0].items[0].answer.kind = 'bogus',
    e => e.blocks[0].curriculumCodes.push('N-6-1'),
    e => e.blocks[0].items[0].response = {type: 'choice', options: ['a'], multi: false},
    e => e.blocks[0].items[0].answer = {kind: 'number', value: 1.5},
    e => e.blocks[0].templateId = 'invalid'
  ];
  for (const change of mutations) { const exam = structuredClone(original); change(exam); assert(checkMathExam(exam).length); }
  const money = structuredClone(Array.from({length: 40}, (_, i) => generateMathExam({grade: 1, mode: 'mixed', units: ['g1-number', 'g1-addsub', 'g1-money']}, seed(i)))
    .find(exam => exam.blocks.some(b => b.items.some(item => item.answer.kind === 'coinsum'))));
  const coin = money.blocks.flatMap(b => b.items).find(i => i.answer.kind === 'coinsum');
  assert(coin);
  coin.answer.example.push(1000);
  assert(checkMathExam(money).length);
});
test('a new paper changes the question types, and ids separate every setting', () => {
  for (const grade of [1, 2]) for (const mode of ['unit', 'mixed']) {
    const units = MATH_UNITS.filter(u => u.grade === grade).map(u => u.id);
    const papers = Array.from({length: 20}, (_, i) => generateMathExam({grade, mode, units}, seed(i)));
    assert(new Set(papers.map(e => e.blocks.map(b => b.templateId).join())).size > 15);
  }
  const one = units => generateMathExam({grade: 2, mode: 'unit', units}, seed(7)).examId;
  assert.notEqual(one(['g2-place', 'g2-addsub', 'g2-unknown', 'g2-times']), one(['g2-place', 'g2-addsub', 'g2-times', 'g2-twostep']));
});
