// Grade 5–6 candidates (Issue #152, Quality Gate v2): offline question kinds checked against solvers written without seeing the generator.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile, readdir} from 'node:fs/promises';
import {R4_TEMPLATES, TEMPLATES, FIGURES, FIGURE_NAMES} from './fixtures/math-g56-candidates.mjs';
import {solve as solveFirst} from './math_oracle/candidates/g56.mjs';
import {solve as solveNew} from './math_oracle/candidates/g56-new.mjs';
import {solve as solveR6, R6_IDS} from './math_oracle/candidates/g56-r6.mjs';
import {FIGURE_NAMES as SITE_NAMES} from '../edu-hub/site/math-figures-upper.js';
import {MATH_CURRICULUM} from '../edu-hub/site/math-curriculum.js';
import {MATH_TEMPLATES} from '../edu-hub/site/math-templates.js';
import {answerKind, random, MATH_GRADES} from '../edu-hub/site/math-engine.js';

// The first 18 kinds have their own solver; f-pie-r1 was rewritten in the second round.
const FIRST = R4_TEMPLATES.slice(0, 18).map(t => t.id).filter(id => id !== 'f-pie-r1');
const solve = (id, data) => R6_IDS.includes(id) ? solveR6(id, data) : (FIRST.includes(id) ? solveFirst : solveNew)(data);
const RUNS = 1000, seedOf = i => (Math.imul(i + 1, 2654435761) >>> 0).toString(16).padStart(8, '0');
const make = (t, i) => t.build(random(seedOf(i), t.id));
const visible = data => structuredClone({context: data.context, figure: data.figure, items: data.items.map(({prompt, response, figure}) => ({prompt, response, ...(figure ? {figure} : {})}))});
const agrees = (a, b) => a.kind === b.kind && (a.kind === 'fraction' ? a.numerator * b.denominator === b.numerator * a.denominator : JSON.stringify(a) === JSON.stringify(b));
const byId = id => TEMPLATES.find(t => t.id === id);
// The same curriculum and oracle checks are used for ordinary draws and injected faults.
function verifyCurriculum(t) {
  assert.ok(t.codes.length && t.codes.every(c => MATH_CURRICULUM.some(x => x.code === c && x.grade === (t.id[0] === 'e' ? 5 : 6))), `${t.id}: invalid or out-of-grade curriculum`);
}
function verifyAnswer(t, data) {
  let answer;
  try { answer = solve(t.id, visible(data))[0]; } catch (error) { throw new Error(`${t.id}: insufficient or invalid question data`, {cause: error}); }
  assert.ok(agrees(answer, data.items[0].answer), `${t.id}: wrong answer`);
}


test('every answer matches the independent solver on 1,000 draws, and no answer is easy to guess', async suite => {
  assert.equal(TEMPLATES.length, 149);
  assert.equal(new Set(TEMPLATES.map(t => t.id)).size, TEMPLATES.length);
  const kinds = code => TEMPLATES.filter(t => t.codes.includes(code)).length; assert.deepEqual(MATH_CURRICULUM.filter(c => c.grade > 4 && kinds(c.code) < 3).map(c => c.code), []);
  for (const t of TEMPLATES) await suite.test(t.id, () => {
      verifyCurriculum(t);
      const looks = new Set(), places = new Map(), note = {largest: 0, smallest: 0, longest: 0};
      for (let i = 0; i < RUNS; i++) {
        const data = make(t, i), [x] = data.items, where = `${t.id} ${i}: ${x.prompt}`;
        assert.deepEqual(data, make(t, i), where);
        assert.ok(!/undefined|NaN|null|\$\{/.test(JSON.stringify([x.prompt, x.solution, x.accepts, x.mistake, x.answer])), where);
        assert.equal(answerKind(x.response), x.answer.kind, where);
        assert.equal(x.rubric.reduce((n, r) => n + r.points, 0), 10, where);
        if (x.answer.kind === 'number') assert.ok(Number.isSafeInteger(x.answer.value) && x.answer.value > 0, where);
        if (x.answer.kind === 'decimal') assert.ok(/^(0|[1-9]\d*)(\.\d*[1-9])?$/.test(x.answer.value) && Number(x.answer.value) > 0, where);
        if (x.answer.kind === 'fraction') assert.ok(x.answer.numerator > 0 && x.answer.denominator <= 60, where);
        if (x.answer.kind === 'compare') places.set(x.answer.value, (places.get(x.answer.value) ?? 0) + 1);
        if (x.answer.kind === 'choice') {
          const at = x.answer.indexes[0], {options} = x.response; assert.equal(new Set(options).size, options.length, where); places.set(at, (places.get(at) ?? 0) + 1);
          const alone = (list, pick) => list[at] === pick(...list) && list.filter(v => v === list[at]).length === 1, sizes = options.map(o => Number(o.replace(/^\[(\d+)\/(\d+)\].*/, (_, a, b) => a / b).match(/^[\d.]+/)?.[0]));
          if (options.length > 2) { note.longest += alone(options.map(o => o.length), Math.max); if (sizes.every(v => v >= 0)) { note.largest += alone(sizes, Math.max); note.smallest += alone(sizes, Math.min); } }
        }
        verifyAnswer(t, data);
        looks.add(x.prompt + JSON.stringify([data.context, data.figure, x.response, x.figure]));
      }
      assert.ok(looks.size >= 8, `${t.id}: ${looks.size}`);
      // Two answers: 40–60 %. More: no place holds the answer more than half of the time, and the largest, smallest or longest option is not a safe guess.
      if (places.size) assert.ok(places.size > 1 && Math.max(...places.values()) <= RUNS * (places.size === 2 ? .6 : .5), `${t.id}: ${JSON.stringify([...places])}`);
      for (const [hint, n] of Object.entries(note)) assert.ok(n <= RUNS * .65, `${t.id}: the ${hint} option is right ${n} times`);
  });
});

// A label may not touch a line of the figure. Widths are estimates: a Chinese character is one font size wide.
function touching(shapes) {
  const lines = [], out = [];
  for (const [tag, a] of shapes) {
    if (a.stroke === '#c4c4c4') continue; // the grid runs behind the labels
    if (tag === 'line') lines.push([[a.x1, a.y1], [a.x2, a.y2]]);
    if (tag === 'polygon') { const p = a.points.split(' ').map(x => x.split(',').map(Number)); p.forEach((x, i) => lines.push([x, p[(i + 1) % p.length]])); }
    if (tag === 'path') { // straight parts only; circles and the curved edge of a cylinder are checked below and by eye
      let at = [0, 0]; const go = to => { lines.push([at, to]); at = to; };
      for (const [, c, rest] of a.d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) { const v = (rest.match(/-?[\d.]+/g) ?? []).map(Number);
        if (c === 'M') at = v; else if (c === 'L') go(v); else if (c === 'H') go([v[0], at[1]]); else if (c === 'V') go([at[0], v[0]]); else if (c === 'h') go([at[0] + v[0], at[1]]); else if (c === 'v') go([at[0], at[1] + v[0]]); else if (c === 'A') at = v.slice(-2); }
    }
    if (tag === 'circle' || tag === 'ellipse') { const rx = a.rx ?? a.r, ry = a.ry ?? a.r, p = [...Array(41)].map((_, i) => [a.cx + rx * Math.cos(i * Math.PI / 20), a.cy + ry * Math.sin(i * Math.PI / 20)]); if (rx > 1) p.slice(1).forEach((x, i) => lines.push([p[i], x])); }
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
  for (const t of TEMPLATES) for (let i = 0; i < 300; i++) {
    const {figure} = make(t, i);
    if (!figure) continue;
    if (!FIGURES[figure.type] && figure.type !== 'table') { assert.ok(SITE_NAMES[figure.type], figure.type); continue; } // drawn and tested on the site already
    if (figure.type === 'table') { assert.ok(figure.rows.every(r => r.length === figure.head.length), t.id); continue; }
    assert.ok(FIGURE_NAMES[figure.type] && !/\d/.test(FIGURE_NAMES[figure.type]), figure.type);
    const [width, height, shapes] = FIGURES[figure.type](figure, {svg: (...a) => a, el: draw, repeat: null});
    assert.ok(width <= 170 && height <= 80); assert.deepEqual(touching(shapes), [], `${t.id} ${i} ${JSON.stringify(figure)}`);
    for (const [tag, a] of shapes) if (tag === 'text') assert.ok(a.x >= 0 && a.x <= width && a.y > 0 && a.y <= height, `${t.id} label outside`);
    if (figure.type === 'areafigure') {
      const p = shapes[0][1].points.split(' ').map(x => x.split(',').map(Number)), length = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), k = length(p[0], p[1]) / figure.points[1][0];
      for (const {from, to, text} of figure.labels) assert.ok(Math.abs(length(p[from], p[to]) / k - parseInt(text)) < .01, t.id);
      assert.ok(Math.abs((p[0][1] - p[2][1]) / k - figure.height) < .01, t.id);
    } else if (figure.type === 'piechart') assert.equal(shapes.filter(s => s[0] === 'path').length, 4);
  }
});

test('wrong answers, impossible figures and unknown questions are caught', () => {
  const changed = (id, change) => { const data = structuredClone(make(byId(id), 3)); change(data); return data; };
  const wrong = {
    'e-fracunlike-b1': x => ({...x, numerator: x.numerator + 1}), 'e-ratio-a1': x => ({...x, value: x.value + 1}), 'f-ratio-b1': x => ({...x, values: x.values.map(v => v * 2)}),
    'f-speed-r1': x => ({...x, indexes: [1 - x.indexes[0]]}), 'e-area-d1': x => ({...x, value: x.value / 2}), 'f-pie-d1': x => ({...x, value: x.value + 5}),
  };
  for (const [id, change] of Object.entries(wrong)) { const t = byId(id), data = make(t, 3); data.items[0].answer = change(data.items[0].answer); assert.throws(() => verifyAnswer(t, data), /wrong answer/, id); }
  const grade5 = byId('e-ratio-a1');
  assert.throws(() => verifyCurriculum({...grade5, codes: ['N-6-7']}), /out-of-grade curriculum/);
  assert.throws(() => verifyCurriculum({...grade5, codes: ['INVALID']}), /invalid or out-of-grade curriculum/);
  assert.throws(() => verifyAnswer(byId('f-speed-b1'), changed('f-speed-b1', d => { d.items[0].prompt = '一輛車跑得多快？'; })), /insufficient or invalid question data/);
  // Found in review: cars at 20 km/h, a third shape that never fits the paper.
  for (let i = 0; i < RUNS; i++) {
    const at = make(byId('f-speed-r1'), i).items[0].prompt.match(/每小時 \d+ 公里/g).slice(0, 2).map(x => +x.match(/\d+/)); assert.ok(at.every(v => v >= 30 && v <= 110), `car ${at}`);
    const {figure} = make(byId('f-scale-d1'), i), right = figure.shapes.map(x => Math.max(...x.points.map(p => p[0]))); assert.ok(Math.max(...right) <= 33 && figure.cols <= 34, 'wider than the paper');
  }
  assert.throws(() => solve('f-pie-b1', visible(changed('f-pie-b1', d => { d.figure.items[0].percent += 5; }))), 'percentages past 100');
  assert.throws(() => solve('e-area-d1', visible(changed('e-area-d1', d => { d.figure.labels[1].text = '99 公分'; }))), 'a side that does not fit the drawing');
  assert.throws(() => solve('e-area-r1', visible(changed('e-area-r1', d => { d.items[0].prompt = d.items[0].prompt.replace(/面積是 \d+/, '面積是 1'); }))), 'an area that does not fit the drawing');
  assert.throws(() => solve('f-speed-b1', visible(changed('f-speed-b1', d => { d.items[0].prompt = '一輛車跑得多快？'; }))), 'a question without numbers');
});

const register = JSON.parse(await readFile(new URL('../docs/math-300/g56-reviews.json', import.meta.url), 'utf8'));
// Kinds untouched since R4 keep their first record. Everything written or changed later ("revised") needs the longer one below.
const original = R4_TEMPLATES.filter(t => t.version === 1), revised = TEMPLATES.filter(t => !original.includes(t));
function reviewProblems(rows, templates = original) {
  const out = [], known = new Map(rows.map(r => [r.id, r]));
  if (known.size !== rows.length || rows.length !== templates.length) out.push('one review for each kind');
  for (const t of templates) {
    const r = known.get(t.id); if (!r) { out.push(`${t.id}: no review`); continue; }
    if (r.hash !== createHash('sha256').update(JSON.stringify([t.id, t.topic, t.codes, Array.from({length: 50}, (_, i) => make(t, i))])).digest('hex').slice(0, 16)) out.push(`${t.id}: changed after the review`);
    if ([r.author, r.solver, r.secondQa].some(v => typeof v !== 'string' || !v.trim()) || new Set([r.author, r.solver, r.secondQa].map(v => v.trim())).size !== 3) out.push(`${t.id}: reviewed own work`);
    if (!/^222[2N]{2}2[2N]2{5}$/.test(r.scores) || r.blind !== 'match' || r.seeds < 1000) out.push(`${t.id}: not passed`);
    if (!['PENDING', 'APPROVED'].includes(r.humanReview)) out.push(`${t.id}: no human review state`);
  }
  return out;
}
test('the R4 review hashes still match the 95 kinds that have not changed', () => {
  assert.equal(original.length, 95);
  const historical = register.templates.filter(r => original.some(t => t.id === r.id));
  assert.deepEqual(reviewProblems(historical), []);
  const broken = change => { const rows = structuredClone(historical); change(rows[5], rows); return reviewProblems(rows).join('\n'); };
  for (const field of ['author', 'solver', 'secondQa']) assert.match(broken(r => { delete r[field]; }), /own work/);
  assert.match(broken(r => { r.hash = '0'; }), /changed after/); assert.match(broken(r => { r.scores = r.scores.replace('2', '1'); }), /not passed/);
  assert.match(broken(r => { r.scores = `N${r.scores.slice(1)}`; }), /not passed/); assert.match(broken(r => { r.secondQa = r.author; }), /own work/); assert.match(broken((r, rows) => { rows.pop(); }), /no review/);
});

// R5 binds the evidence to every fixed draw used for qualification; R4 hashes remain readable.
export function evidenceHash(t) {
  const content = [t.id, t.version, t.topic, t.kind, t.codes, t.evidence,
    Array.from({length: RUNS}, (_, i) => make(t, i))];
  return createHash('sha256').update(JSON.stringify(content)).digest('hex');
}

function revisedProblems(rows, templates = revised) {
  const out = [], known = new Map(rows.map(row => [row.id, row]));
  if (rows.length !== templates.length || known.size !== rows.length) out.push('one record for each kind');
  for (const t of templates) {
    const row = known.get(t.id);
    if (!row) { out.push(t.id + ': no review'); continue; }
    if (row.hash !== evidenceHash(t) || row.version !== t.version
      || JSON.stringify(row.codes) !== JSON.stringify(t.codes)) out.push(t.id + ': evidence stale');
    if (!row.source || row.humanReview !== 'PENDING') out.push(t.id + ': source or human status missing');
    if (row.status !== 'DRAFT') {
      const names = [row.author, row.solver, row.secondQa];
      if (row.status !== 'AI_QA_PASS' || row.gates?.length !== 7 || row.gates.some(v => v !== 'PASS')
        || !names.every(v => typeof v === 'string' && v.trim())
        || new Set(names.map(v => v.trim())).size !== 3
        || row.seeds !== RUNS || row.blind !== 'match'
        || !/^222[2N]{2}2[2N]2{5}$/.test(row.scores)) out.push(t.id + ': status exceeds the evidence');
    }
  }
  return out;
}

test('later records bind exact candidate content and reject false AI qualification', () => {
  assert.equal(revised.length, 54);
  const rows = register.templates.filter(r => !original.some(t => t.id === r.id));
  assert.deepEqual(revisedProblems(rows), []);
  const item = structuredClone(rows[0]);
  const expectProblems = change => {
    const copy = structuredClone(item);
    change(copy);
    return revisedProblems([copy], [byId(copy.id)]).join('; ');
  };
  assert.match(expectProblems(r => { r.hash = '0'.repeat(64); }), /evidence stale/);
  assert.match(expectProblems(r => { delete r.source; }), /source or human status missing/);
  assert.match(expectProblems(r => { r.status = 'AI_QA_PASS'; r.gates = ['PASS']; }), /status exceeds/);
  assert.match(expectProblems(r => { r.status = 'AI_QA_PASS'; r.scores = r.scores.replace('2', '1'); }), /status exceeds/);
  assert.match(expectProblems(r => { r.status = 'AI_QA_PASS'; r.secondQa = r.author; }), /status exceeds/);
  // A kind removed in R6 may not come back under its old record.
  assert.ok(register.retired.length && register.retired.every(r => r.reason && !byId(r.id)));
  assert.match(expectProblems(r => { r.humanReview = 'APPROVED'; }), /source or human status missing/);
});

// Limits written in the official curriculum text (grades 5-6). The first review never compared items with it, so these are checked by program.
test('questions stay inside the limits of the curriculum', () => {
  const each = (test, check) => { for (const t of TEMPLATES.filter(test)) for (let i = 0; i < RUNS; i++) { const d = make(t, i), x = d.items[0]; check([d.context ?? '', x.prompt, ...(x.response.options ?? [])].join(' '), x, `${t.id} ${i}: ${x.prompt}`); } };
  const has = code => t => t.codes.includes(code);
  // N-5-4: one-digit denominators, or one is a multiple of the other, or multiplying by 2 to 5 is enough.
  const lcm = (a, b) => { let m = a; while (m % b) m += a; return m; };
  const allowed = (a, b) => (a < 10 && b < 10) || a % b === 0 || b % a === 0 || (lcm(a, b) / a <= 5 && lcm(a, b) / b <= 5);
  assert.ok(allowed(12, 18) && !allowed(5, 11));
  each(has('N-5-4'), (text, x, where) => { const [a, b] = [...text.matchAll(/\/(\d+)\]/g)].map(m => +m[1]); assert.ok(allowed(a, b), where); });
  each(t => t.id === 'f-prime-b1', (text, x, where) => assert.ok(x.response.options.every(o => +o <= 20), where)); // N-6-1
  each(t => has('N-6-3')(t) || has('N-6-4')(t), (text, x, where) => assert.ok(!/餘|剩/.test(text), where)); // no remainders
  each(has('N-5-14'), (text, x, where) => assert.ok(/立方公尺/.test(text) && !/立方公分/.test(text), where));
  each(has('N-5-11'), (text, x, where) => assert.ok(!/誤差|近似值/.test(text), where));
  each(has('S-5-7'), (text, x, where) => assert.ok(!/[七八九十]角[柱錐]/.test(text), where));
  each(has('D-6-2'), (text, x, where) => assert.ok(!/機率|幾分之幾/.test(text), where));
  each(t => t.id === 'e-laws-r1', (text, x, where) => { for (const [, a, b] of text.matchAll(/（(\d+) － (\d+)）/g)) assert.ok(+a > +b, where); }); // no negative numbers
});

test('a second mathematically equivalent choice and insufficient data are rejected', () => {
  const t = byId('f-r5-rel-expr-b1'), data = Array.from({length: 40}, (_, i) => make(t, i)).find(d => /全長 \d+ 公尺/.test(d.items[0].prompt));
  verifyAnswer(t, data);
  const duplicate = structuredClone(data), item = duplicate.items[0], right = item.answer.indexes[0], total = item.prompt.match(/全長 (\d+) 公尺/)[1];
  item.response.options[(right + 1) % item.response.options.length] = `y ＋ x ＝ ${total}`;
  assert.throws(() => verifyAnswer(t, duplicate), /insufficient or invalid question data/);

  const missing = structuredClone(make(byId('e-r5-plane-b1'), 7));
  missing.items[0].prompt = '長方體的兩個面互相平行嗎？';
  assert.throws(() => verifyAnswer(byId('e-r5-plane-b1'), missing), /insufficient or invalid question data/);
});

test('the candidates stay out of the exam', async () => {
  assert.deepEqual(MATH_GRADES, [1, 2, 3, 4]);
  assert.ok(!MATH_TEMPLATES.some(t => /^[ef]-/.test(t.topic)));
  assert.ok(MATH_CURRICULUM.filter(c => c.grade > 4).every(c => c.status === 'catalogued'));
  for (const name of (await readdir(new URL('../edu-hub/site', import.meta.url))).filter(n => /^math-.*\.js$/.test(n))) assert.ok(!/math-g56|candidates\/g56/.test(await readFile(new URL(`../edu-hub/site/${name}`, import.meta.url), 'utf8')), name);
});
