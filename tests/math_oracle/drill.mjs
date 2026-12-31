// Independent oracle: infer the operation and solve from the printed prompt alone.
import assert from 'node:assert/strict';

export function solveDrill(prompt) {
  const match = /^(用直式算算看：)?(\d+) ([＋－]) (\d+) ＝（　　）$/.exec(prompt);
  assert.ok(match, prompt);
  const [, vertical, left, sign, right] = match;
  const a = Number(left), b = Number(right), add = sign === '＋';
  const answer = add ? a + b : a - b;
  assert.ok(answer > 0 && b > 0);
  if (vertical) {
    assert.ok([a, b, answer].every(n => n >= 10 && n < 100));
    assert.ok(add ? a % 10 + b % 10 >= 10 : a % 10 < b % 10);
    return {skill: add ? 'carry' : 'borrow', answer};
  }
  const sum = add ? answer : a;
  assert.ok(sum <= 18 && b <= 9 && (add ? a : answer) <= 9);
  return {skill: (add ? 'add' : 'sub') + (sum <= 10 ? '10' : '18'), answer};
}
