// Grade 5–6 candidates (Issue #152 R3-S04): offline question kinds checked against a solver written without seeing the generator.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile, readdir} from 'node:fs/promises';
import {TEMPLATES, FIGURES, FIGURE_NAMES} from './fixtures/math-g56-candidates.mjs';
import {solve} from './math_oracle/candidates/g56.mjs';
import {MATH_CURRICULUM} from '../edu-hub/site/math-curriculum.js';
import {MATH_TEMPLATES} from '../edu-hub/site/math-templates.js';
import {answerKind, random, MATH_GRADES} from '../edu-hub/site/math-engine.js';

const RUNS = 400, seedOf = i => (Math.imul(i + 1, 2654435761) >>> 0).toString(16).padStart(8, '0');
const make = (t, i) => t.build(random(seedOf(i), t.id));
const visible = data => structuredClone({context: data.context, figure: data.figure, items: data.items.map(({prompt, response}) => ({prompt, response}))});
const agrees = (a, b) => a.kind === b.kind && (a.kind === 'fraction' ? a.numerator * b.denominator === b.numerator * a.denominator : JSON.stringify(a) === JSON.stringify(b));
const byId = id => TEMPLATES.find(t => t.id === id);

test('six families with three kinds each; every answer matches the independent solver', () => {
  assert.equal(TEMPLATES.length, 18); assert.equal(new Set(TEMPLATES.map(t => t.topic)).size, 6);
  for (const t of TEMPLATES) {
    assert.ok(t.codes.length && t.codes.every(c => MATH_CURRICULUM.some(x => x.code === c && x.grade === (t.id[0] === 'e' ? 5 : 6))), t.id);
    const looks = new Set(), choices = new Set();
    for (let i = 0; i < RUNS; i++) {
      const data = make(t, i), [x] = data.items, where = `${t.id} ${i}: ${x.prompt}`;
      assert.deepEqual(data, make(t, i), where);
      assert.ok(!/undefined|NaN|null|\$\{/.test(JSON.stringify([x.prompt, x.solution, x.accepts, x.mistake, x.answer])), where);
      assert.equal(answerKind(x.response), x.answer.kind, where);
      assert.equal(x.rubric.reduce((n, r) => n + r.points, 0), 10, where);
      if (x.answer.kind === 'number') assert.ok(Number.isSafeInteger(x.answer.value) && x.answer.value > 0, where);
      if (x.answer.kind === 'fraction') assert.ok(x.answer.numerator > 0 && x.answer.denominator <= 60, where);
      if (x.answer.kind === 'choice') choices.add(x.answer.indexes[0]);
      assert.ok(agrees(solve(visible(data))[0], x.answer), where);
      looks.add(x.prompt + JSON.stringify(data.figure));
    }
    assert.ok(looks.size >= 12, `${t.id}: ${looks.size}`);
    if (choices.size) assert.equal(choices.size, 2, `${t.id}: both answers must appear`);
  }
});

// A label may not touch a line of the figure. Widths are estimates: a Chinese character is one font size wide.
function touching(shapes) {
  const lines = [], out = [];
  for (const [tag, a] of shapes) {
    if (tag === 'line') lines.push([[a.x1, a.y1], [a.x2, a.y2]]);
    if (tag === 'polygon') { const p = a.points.split(' ').map(x => x.split(',').map(Number)); p.forEach((x, i) => lines.push([x, p[(i + 1) % p.length]])); }
    if (tag === 'path' && a.d.includes('A')) { const [x, y, u, v] = a.d.match(/-?[\d.]+/g).map(Number); lines.push([[x, y], [u, v]]); }
  }
  for (const [tag, a, words] of shapes) if (tag === 'text') {
    const wide = [...words].reduce((n, c) => n + (/[\d ]/.test(c) ? .5 : 1), 0) * a['font-size'], left = a['text-anchor'] === 'start' ? a.x : a['text-anchor'] === 'end' ? a.x - wide : a.x - wide / 2, top = a.y - a['font-size'] * .85;
    if (left < 0) out.push(`${words} cut`);
    for (const [[x, y], [u, v]] of lines) for (let i = 0; i <= 200; i++) { const px = x + (u - x) * i / 200, py = y + (v - y) * i / 200; if (px > left && px < left + wide && py > top && py < a.y) { out.push(words); break; } }
  }
  return out;
}

test('figures are drawn to scale', () => {
  const draw = (tag, attributes, text) => [tag, attributes, text];
  for (let i = 0; i < 60; i++) for (const t of TEMPLATES) {
    const {figure} = make(t, i);
    if (!figure) continue;
    assert.ok(FIGURE_NAMES[figure.type] && !/\d/.test(FIGURE_NAMES[figure.type]));
    const [width, height, shapes] = FIGURES[figure.type](figure, {svg: (...a) => a, el: draw, repeat: null});
    assert.ok(width <= 170 && height <= 80); assert.deepEqual(touching(shapes), [], `${t.id} ${i} ${JSON.stringify(figure)}`);
    for (const [tag, a] of shapes) if (tag === 'text') assert.ok(a.x >= 0 && a.x <= width && a.y > 0 && a.y <= height, `${t.id} label outside`);
    if (figure.type === 'areafigure') {
      const p = shapes[0][1].points.split(' ').map(x => x.split(',').map(Number)), length = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), k = length(p[0], p[1]) / figure.points[1][0];
      for (const {from, to, text} of figure.labels) assert.ok(Math.abs(length(p[from], p[to]) / k - parseInt(text)) < .01, t.id);
      assert.ok(Math.abs((p[0][1] - p[2][1]) / k - figure.height) < .01, t.id);
    } else assert.equal(shapes.filter(s => s[0] === 'path').length, 4);
  }
});

test('wrong answers, impossible figures and unknown questions are caught', () => {
  const changed = (id, change) => { const data = structuredClone(make(byId(id), 3)); change(data); return data; };
  const wrong = {
    'e-fracunlike-b1': x => ({...x, numerator: x.numerator + 1}), 'e-ratio-a1': x => ({...x, value: x.value + 1}), 'f-ratio-b1': x => ({...x, values: x.values.map(v => v * 2)}),
    'f-speed-r1': x => ({...x, indexes: [1 - x.indexes[0]]}), 'e-area-d1': x => ({...x, value: x.value / 2}), 'f-pie-d1': x => ({...x, value: x.value + 5}),
  };
  for (const [id, change] of Object.entries(wrong)) { const data = make(byId(id), 3); assert.ok(!agrees(solve(visible(data))[0], change(data.items[0].answer)), id); }
  assert.throws(() => solve(visible(changed('f-pie-b1', d => { d.figure.items[0].percent += 5; }))), 'percentages past 100');
  assert.throws(() => solve(visible(changed('e-area-d1', d => { d.figure.labels[1].text = '99 公分'; }))), 'a side that does not fit the drawing');
  assert.throws(() => solve(visible(changed('e-area-r1', d => { d.items[0].prompt = d.items[0].prompt.replace(/面積是 \d+/, '面積是 1'); }))), 'an area that does not fit the drawing');
  assert.throws(() => solve(visible(changed('f-speed-b1', d => { d.items[0].prompt = '一輛車跑得多快？'; }))), 'a question without numbers');
});

test('the candidates stay out of the exam', async () => {
  assert.deepEqual(MATH_GRADES, [1, 2, 3, 4]);
  assert.ok(!MATH_TEMPLATES.some(t => /^[ef]-/.test(t.topic)));
  assert.ok(MATH_CURRICULUM.filter(c => c.grade > 4).every(c => c.status === 'catalogued'));
  for (const name of (await readdir(new URL('../edu-hub/site', import.meta.url))).filter(n => /^math-.*\.js$/.test(n))) assert.ok(!/g56-candidates/.test(await readFile(new URL(`../edu-hub/site/${name}`, import.meta.url), 'utf8')), name);
});
