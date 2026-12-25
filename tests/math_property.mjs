// Checks every question template and whole papers without a browser.
//   node tests/math_property.mjs                 all topics, whole papers and the independent solvers
//   node tests/math_property.mjs --topics b-cm,b-time   one lane while writing questions (no solvers, no papers)
import {existsSync} from 'node:fs';
import {MATH_TEMPLATES} from '../edu-hub/site/math-templates.js';
import {MATH_TOPICS} from '../edu-hub/site/math-topics.js';
import {MATH_TEXTBOOKS} from '../edu-hub/site/math-textbooks.js';
import {answerKind, generateMathExam, checkMathExam, studentView, random, MATH_KINDS, MATH_LEVELS, MATH_COUNTS} from '../edu-hub/site/math-engine.js';

const at = process.argv.indexOf('--topics'), only = at > 0 ? process.argv[at + 1].split(',') : null;
const topics = MATH_TOPICS.filter(t => !only || only.includes(t.id)), NEED = {basic: 3, applied: 2, data: 2, reason: 2};
const problems = new Map();
const fail = (where, what) => { const key = `${where}: ${what}`; problems.set(key, (problems.get(key) || 0) + 1); };
const seedOf = i => (Math.imul(i + 1, 2654435761) >>> 0).toString(16).padStart(8, '0');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const SOLVERS = {};
if (!only) for (const name of ['1', '2', 'measure', 'shape', '3-number', '3-part', '3-measure', '4-number', '4-part', '4-shape']) {
  const file = new URL(`./math_oracle/${name}.mjs`, import.meta.url);
  if (existsSync(file)) SOLVERS[name] = (await import(file)).solve; else fail('solver', `${name} missing`);
}
const MEASURE = ['a-len', 'a-len2', 'a-clock', 'a-calendar', 'b-cm', 'b-metre', 'b-time', 'b-date', 'b-area', 'b-capacity', 'b-weight'];
const SHAPE = ['a-shape', 'a-figure', 'a-sort', 'b-shape', 'b-solid', 'b-share', 'b-fraction'];
const UPPER = {
  '3-number': ['c-n10000', 'c-line', 'c-add4', 'c-mul1', 'c-div1', 'c-div2', 'c-twostep'], '3-part': ['c-frac', 'c-fracadd', 'c-dec', 'c-inverse', 'c-rule', 'c-table'],
  '3-measure': ['c-mm', 'c-angle', 'c-area', 'c-ml', 'c-kg', 'c-circle', 'c-time'], '4-number': ['d-big', 'd-mul', 'd-div', 'd-muldiv', 'd-mix', 'd-simple', 'd-round'],
  '4-part': ['d-frac', 'd-fracadd', 'd-eqfrac', 'd-dec2', 'd-decmul', 'd-pattern', 'd-chart'], '4-shape': ['d-angle', 'd-tri', 'd-quad', 'd-area', 'd-volume', 'd-km', 'd-time'],
};
const solverFor = topic => Object.keys(UPPER).find(name => UPPER[name].includes(topic)) ?? (MEASURE.includes(topic) ? 'measure' : SHAPE.includes(topic) ? 'shape' : topic[0] === 'a' ? '1' : '2');

// Numbers in the visible text and answers that go past what children have learned by then.
function numbersIn(value, out = []) {
  if (typeof value === 'string') out.push(...(value.match(/\d+(\.\d+)?/g) || []).map(Number));
  return out;
}
let cases = 0;
const ids = new Set();
for (const topic of topics) {
  const mine = MATH_TEMPLATES.filter(t => t.topic === topic.id);
  for (const [kind, n] of Object.entries(NEED)) if (mine.filter(t => t.kind === kind).length < n) fail(topic.id, `needs ${n} ${kind}`);
  for (const t of mine) {
    if (ids.has(t.id)) fail(t.id, 'duplicate id'); ids.add(t.id);
    if (!t.id.startsWith(`${topic.id}-${t.kind[0]}`) || !Object.hasOwn(MATH_KINDS, t.kind) || !t.evidence) fail(t.id, 'id, kind or evidence');
    const looks = new Set(), runs = only ? 300 : 400;
    for (let i = 0; i < runs; i++) {
      let data;
      try { data = t.build(random(seedOf(i), t.id)); } catch (error) { fail(t.id, `throws ${error.message}`); break; }
      if (!same(data, t.build(random(seedOf(i), t.id)))) fail(t.id, 'not repeatable');
      cases++;
      looks.add(JSON.stringify([data.context, data.figure, data.items.map(x => [x.prompt, x.figure, x.response])]));
      if (!Array.isArray(data.items) || !data.items.length || data.items.length > 3) { fail(t.id, 'item count'); break; }
      if (/undefined|NaN|\bnull\b|\[object/.test(JSON.stringify([data.context ?? '', data.items.map(x => [x.prompt, x.solution, x.accepts, x.mistake, x.response, x.answer])]))) fail(t.id, 'broken text');
      if (/-\d/.test(JSON.stringify([data.context ?? '', data.items.map(x => [x.prompt, x.solution, x.accepts, x.mistake])]))) fail(t.id, 'negative number');
      for (const x of data.items) {
        const r = x.response, a = x.answer;
        if (answerKind(r) !== a?.kind) { fail(t.id, 'response and answer kinds'); continue; }
        if (x.points !== 10 || x.rubric.reduce((n, y) => n + y.points, 0) !== 10) fail(t.id, 'rubric is not 10 points');
        if (/\d+ ?分(?!鐘|成|裝|別|類|給|到|在|的|一|公)/.test([x.accepts, x.mistake].join()) && !/clock|time/.test(topic.id)) fail(t.id, 'points written in accepts or mistake');
        if (a.kind === 'choice') {
          if (new Set(r.options).size !== r.options.length) fail(t.id, 'same option twice');
          if (!a.indexes.length || a.indexes.some(k => !(k in r.options)) || (!r.multi && a.indexes.length !== 1)) fail(t.id, 'choice answer');
        }
        const values = a.kind === 'number' ? [a.value] : a.kind === 'numbers' || a.kind === 'order' ? a.values : [];
        if (values.some(v => typeof v === 'string' ? !(Number(v) >= 0) : !Number.isSafeInteger(v) || v < 0)) fail(t.id, 'answer is not a whole number');
        if (topic.id !== 'b-date' && [...values, ...(a.kind === 'decimal' ? [a.value] : [])].some(v => v > topic.limit)) fail(t.id, `answer past ${topic.limit}`);
        const text = [data.context, x.prompt, ...(r.options ?? [])].filter(Boolean);
        if (!['b-date'].includes(topic.id) && text.flatMap(s => numbersIn(s)).some(v => v > topic.limit)) fail(t.id, `number past ${topic.limit}`);
        if (topic.grade === 1 && /[□＞＜<>]/.test(text.join())) fail(t.id, 'grade 1 symbol');
        if (topic.grade < 3 && /除以|除法|÷/.test(text.join())) fail(t.id, 'division is taught later');
        if (/\[(?!(\d+ )?\d+\/\d+\])/.test([...text, ...x.solution, x.accepts, x.mistake].join())) fail(t.id, 'broken fraction markup');
        if (/他|她|康軒|南一|翰林|課本|習作/.test(text.join().replaceAll('其他', ''))) fail(t.id, 'word not allowed');
      }
      if (!only && SOLVERS[solverFor(topic.id)]) {
        const block = structuredClone({context: data.context, figure: data.figure, items: data.items.map(({prompt, figure, response}) => ({prompt, ...(figure ? {figure} : {}), response}))});
        let found; try { found = SOLVERS[solverFor(topic.id)](block); } catch (error) { found = null; fail(t.id, `solver error ${error.message}`); }
        data.items.forEach((x, k) => {
          const got = found?.[k];
          if (!got) return fail(t.id, 'solver does not know this question');
          if (x.answer.kind === 'coinsum') { if (got.target !== x.answer.target) fail(t.id, 'solver disagrees'); }
          else if (x.answer.kind === 'draw') { if (got.kind !== 'draw' || got.valid !== true) fail(t.id, 'solver disagrees'); }
          else if (!same(got, x.answer)) fail(t.id, `solver disagrees: ${JSON.stringify(got)} / ${JSON.stringify(x.answer)} / ${x.prompt.slice(0, 40)}`);
        });
      }
    }
    if (looks.size < 4) fail(t.id, `only ${looks.size} different questions`);
    else if (looks.size < 12) console.log(`note ${t.id}: ${looks.size} different questions`);
  }
}
console.log(`templates ${ids.size}, cases ${cases}`);

if (!only) {
  let papers = 0;
  const make = (config, i, where) => {
    try {
      const exam = generateMathExam(config, seedOf(i)); papers++;
      if (checkMathExam(exam).length) fail(where, 'paper check');
      if (!same(exam, generateMathExam(config, seedOf(i)))) fail(where, 'paper is not repeatable');
      const student = JSON.stringify(studentView(exam));
      for (const word of ['"answer"', '"solution"', '"rubric"', '"mistake"', '"accepts"', '"seed"', '"templateId"', '"evidence"']) if (student.includes(word)) fail(where, `student paper has ${word}`);
    } catch (error) { fail(where, `${error.code || error.message} ${error.maxCount ?? ''}`); }
  };
  for (const b of MATH_TEXTBOOKS) {
    const base = {publisher: b.publisher, grade: b.grade};
    // One unit alone: 100 papers, half with 10 questions and half with 20, over every level.
    for (const u of b.units) for (let i = 0; i < 100; i++) make({...base, units: [u.id], count: i % 2 ? 20 : 10, level: Object.keys(MATH_LEVELS)[i % 4 ^ (i >> 2) % 4]}, i, `${b.publisher} ${b.grade} ${u.id}`);
    // The first half (midterm) and the whole semester, every length and level.
    for (const units of [b.units.slice(0, 5), b.units]) for (const count of MATH_COUNTS) for (const level of Object.keys(MATH_LEVELS)) for (let i = 0; i < 5; i++) make({...base, units: units.map(u => u.id), count, level}, i, `${b.publisher} ${b.grade}-${b.semester} ${units.length} units ${count} ${level}`);
  }
  console.log(`papers ${papers}`);
}
for (const [what, n] of problems) console.log(`FAIL ${what} (${n})`);
if (problems.size) process.exit(1);
console.log('PASS');
