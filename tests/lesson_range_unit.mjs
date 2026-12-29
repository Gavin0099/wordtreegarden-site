import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

// The picker has browser-root imports, so load only its exported pure rule in Node.
const source = await readFile(new URL('../edu-hub/site/lesson-picker.js', import.meta.url), 'utf8');
const rule = source.match(/export function lessonRange\([\s\S]*?\n}/)[0];
const {lessonRange} = await import('data:text/javascript,' + encodeURIComponent(rule));

for (const count of [12, 11, 7, 6, 1]) {
  test(`${count} lessons split by number`, () => {
    const numbers = Array.from({length: count}, (_, i) => i + 1);
    const half = Math.ceil(count / 2);
    assert.deepEqual(lessonRange(numbers, numbers, 'mid'), numbers.slice(0, half));
    assert.deepEqual(lessonRange(numbers, numbers, 'final'), numbers.slice(half));
    assert.deepEqual(lessonRange(numbers, numbers, 'all'), numbers);
  });
}
test('a missing lesson does not move the midpoint', () => {
  const expected = Array.from({length: 12}, (_, i) => i + 1);
  const available = expected.filter(n => n !== 2);
  assert.deepEqual(lessonRange(available, expected, 'mid'), [1, 3, 4, 5, 6]);
  assert.deepEqual(lessonRange(available, expected, 'final'), [7, 8, 9, 10, 11, 12]);
});
