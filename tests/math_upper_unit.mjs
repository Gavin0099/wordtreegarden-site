import test from 'node:test';
import assert from 'node:assert/strict';
import {UPPER_TOPICS} from '../edu-hub/site/math-upper.js';
import {TEMPLATES} from '../edu-hub/site/math-upper-questions.js';
import {MATH_TEMPLATES} from '../edu-hub/site/math-templates.js';
import {MATH_TEXTBOOKS} from '../edu-hub/site/math-textbooks.js';
import {generateMathExam, checkMathExam, MATH_COUNTS, MATH_LEVELS} from '../edu-hub/site/math-engine.js';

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
