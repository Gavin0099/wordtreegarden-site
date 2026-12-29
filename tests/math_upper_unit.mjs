import test from 'node:test';
import assert from 'node:assert/strict';
import {UPPER_TOPICS} from '../edu-hub/site/math-upper.js';
import {TEMPLATES} from '../edu-hub/site/math-upper-questions.js';
import {MATH_TEMPLATES} from '../edu-hub/site/math-templates.js';
import {MATH_TEXTBOOKS} from '../edu-hub/site/math-textbooks.js';
import {generateMathExam, checkMathExam, mixOf, random, MATH_COUNTS, MATH_LEVELS} from '../edu-hub/site/math-engine.js';

test('upper mappings and book capacity', () => {
  const ids = Object.values(UPPER_TOPICS).flatMap(([, , ids]) => ids.split(' '));
  assert.equal(ids.length, 149);
  assert.equal(new Set(ids).size, 149);
  assert.deepEqual([...ids].sort(), TEMPLATES.map(t => t.id).sort());
  assert.equal(MATH_TEMPLATES.filter(t => ids.includes(t.id)).length, 149);
  const books = MATH_TEXTBOOKS.filter(b => b.grade >= 5);
  assert.equal(books.length, 12);
  const failures = [];
  for (const b of books) for (const [range, units] of [['期中', b.units.slice(0, Math.ceil(b.units.length / 2))], ['期末', b.units]]) for (const level of Object.keys(MATH_LEVELS)) {
    let max = 0;
    for (const count of MATH_COUNTS) {
      let all = true;
      for (let i = 0; i < 30 && all; i++) { // one failed draw settles this size
        try {
          const exam = generateMathExam({publisher: b.publisher, grade: b.grade, units: units.map(u => u.id), level, count}, i.toString(16).padStart(8, '0'));
          assert.deepEqual(checkMathExam(exam), []);
        } catch (e) {
          if (e.code !== 'NOT_ENOUGH') failures.push(`${b.publisher} ${b.grade}-${b.semester} ${range} ${level} ${count} seed ${i}: ${e.message}`);
          all = false;
        }
      }
      if (all) max = count;
      if (count === 10 && !all) failures.push(`10 unavailable: ${b.publisher} ${b.grade}-${b.semester} ${range} ${level}`);
    }
    console.log(`CAPACITY ${b.publisher} ${b.grade}-${b.semester} ${range} ${level} ${max}`);
  }
  assert.deepEqual(failures, []);
});

test('upper papers spread templates across topics and respect two-use capacity', () => {
  for (const b of MATH_TEXTBOOKS.filter(b => b.grade >= 5)) for (const units of [b.units.slice(0, Math.ceil(b.units.length / 2)), b.units]) for (const level of Object.keys(MATH_LEVELS)) for (const count of [10, 20]) {
    const config = {publisher: b.publisher, grade: b.grade, units: units.map(u => u.id), level, count};
    const topics = new Set(units.flatMap(u => u.topics));
    const available = MATH_TEMPLATES.filter(t => topics.has(t.topic));
    for (let seed = 0; seed < 20; seed++) {
      let exam;
      try { exam = generateMathExam(config, seed.toString(16).padStart(8, '0')); }
      catch (e) { if (e.code === 'NOT_ENOUGH') continue; throw e; }
      const uses = new Map();
      for (const block of exam.blocks) {
        const previous = uses.get(block.templateId) ?? 0;
        if (['reason', 'data'].includes(block.kind) && previous) {
          const unused = available.filter(t => t.kind === block.kind && !uses.has(t.id));
          assert.equal(unused.length, 0, `${b.publisher} ${b.grade}-${b.semester} ${level} ${count}: ${block.templateId} repeated before ${unused.map(t => t.id)}`);
        }
        uses.set(block.templateId, previous + 1);
      }
      if (available.length * 2 >= count) assert.ok([...uses.values()].every(n => n <= 2), `${b.publisher} ${b.grade}-${b.semester} ${level} ${count}`);
    }
  }
});

test('han-lin grade 5 semester 2 mixed allocation', () => {
  const b = MATH_TEXTBOOKS.find(b => b.publisher === 'han-lin' && b.grade === 5 && b.semester === 2);
  const config = {publisher: b.publisher, grade: b.grade, units: b.units.map(u => u.id), level: 'mixed', count: 20};
  assert.deepEqual(mixOf(config), {basic: 8, applied: 8, data: 2, reason: 2});
});

test('upper hints do not present the answer as a mistake or leak variables', () => {
  let oneSeen = false;
  const algebra = {'e-formula-b1': 'ah', 'e-formula-r1': 'ab', 'e-r5-formula-a1': 'abh', 'f-rel-r1': 'xy', 'f-r5-rel-expr-b1': 'xy', 'f-r6-relation-r1': 'xy'};
  for (const t of TEMPLATES) for (let i = 0; i < 200; i++) {
    const data = t.build(random(i.toString(16).padStart(8, '0'), t.id));
    for (const item of data.items) {
      const text = JSON.stringify([data.context, data.figure, item.prompt, item.response, item.solution, item.accepts, item.mistake]);
      assert.doesNotMatch(text, /undefined|NaN|\[object|原來數量的 [a-wz] 倍/, t.id);
      for (const part of [data.context, item.prompt, ...item.solution, item.accepts, item.mistake]) {
        for (const [letter] of (part ?? '').matchAll(/(?<![A-Za-z])[a-z](?![A-Za-z])/g)) {
          assert.ok((algebra[t.id] ?? '').includes(letter), `${t.id}: unexpected variable ${letter} in ${part}`);
        }
      }
      const match = item.mistake.match(/(?:寫成|算成)\s*(?:\[(\d+)\/(\d+)\]|(\d+(?:\.\d+)?))/);
      if (match && ['number', 'decimal', 'fraction'].includes(item.answer.kind)) {
        const wrong = match[1] ? Number(match[1]) / Number(match[2]) : Number(match[3]);
        const answer = item.answer.kind === 'fraction' ? item.answer.numerator / item.answer.denominator : Number(item.answer.value);
        assert.notEqual(wrong, answer, `${t.id}: ${item.mistake}`);
      }
      if (t.id === 'e-fracdiv-a1' && item.mistake.includes('被除數和除數弄反')) oneSeen = true;
    }
  }
  assert.ok(oneSeen, 'n = 1 was exercised');
});
