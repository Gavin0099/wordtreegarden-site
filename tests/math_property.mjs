// Checks every question template and whole papers without a browser.
//   node tests/math_property.mjs                 all topics, whole papers and the independent solvers
//   node tests/math_property.mjs --topics b-cm,b-time   one lane while writing questions (no solvers, no papers)
import {existsSync} from 'node:fs';
import {MATH_TEMPLATES} from '../edu-hub/site/math-templates.js';
import {MATH_TOPICS} from '../edu-hub/site/math-topics.js';
import {MATH_TEXTBOOKS} from '../edu-hub/site/math-textbooks.js';
import {answerKind, generateMathExam, checkMathExam, studentView, random, MATH_KINDS, MATH_LEVELS, MATH_COUNTS} from '../edu-hub/site/math-engine.js';
import {R4_TEMPLATES} from '../edu-hub/site/math-upper-questions.js';
import {solve as solveFirst} from './math_oracle/candidates/g56.mjs';
import {solve as solveNew} from './math_oracle/candidates/g56-new.mjs';
import {solve as solveR6, R6_IDS} from './math_oracle/candidates/g56-r6.mjs';

const at = process.argv.indexOf('--topics'), only = at > 0 ? process.argv[at + 1].split(',') : null;
// --part 1/4 runs a quarter of the topics and books, so four can run side by side.
const [part, parts] = (process.argv[process.argv.indexOf('--part') + 1 || process.argv.length] ?? '1/1').split('/').map(Number), mine = (_, i) => i % parts === part - 1;
const topics = MATH_TOPICS.filter(t => !only || only.includes(t.id)).filter(mine), NEED = {basic: 3, applied: 2, data: 2, reason: 2};
const problems = new Map();
const fail = (where, what) => { const key = `${where}: ${what}`; problems.set(key, (problems.get(key) || 0) + 1); };
const seedOf = i => (Math.imul(i + 1, 2654435761) >>> 0).toString(16).padStart(8, '0');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const SOLVERS = {};
// Grades 1 and 2 have a solver for each lane, grades 3 and 4 one for each topic.
if (!only) for (const name of ['1', '2', 'measure', 'shape', ...MATH_TOPICS.filter(t => t.grade > 2 && t.grade <= 4).map(t => t.id)]) {
  const file = new URL(`./math_oracle/${/^[cd]-/.test(name) ? 'upper/' : ''}${name}.mjs`, import.meta.url);
  if (existsSync(file)) SOLVERS[name] = (await import(file)).solve; else fail('solver', `${name} missing`);
}
const MEASURE = ['a-len', 'a-len2', 'a-clock', 'a-calendar', 'b-cm', 'b-metre', 'b-time', 'b-date', 'b-area', 'b-capacity', 'b-weight'];
const SHAPE = ['a-shape', 'a-figure', 'a-sort', 'b-shape', 'b-solid', 'b-share', 'b-fraction'];
const solverFor = topic => /^[cd]-/.test(topic) ? topic : MEASURE.includes(topic) ? 'measure' : SHAPE.includes(topic) ? 'shape' : topic[0] === 'a' ? '1' : '2';
const firstUpper = new Set(R4_TEMPLATES.slice(0, 18).map(t => t.id).filter(id => id !== 'f-pie-r1'));
const solveUpper = (id, block) => R6_IDS.includes(id) ? solveR6(id, block) : (firstUpper.has(id) ? solveFirst : solveNew)(block);

// Numbers in the visible text and answers that go past what children have learned by then.
function numbersIn(value, out = []) {
  if (typeof value === 'string') out.push(...(value.match(/\d+(\.\d+)?/g) || []).map(Number));
  return out;
}
// Works out every sum written in a solution, so a wrong working cannot reach the answer sheet.
function valueOf(text) {
  const s = text.replace(/\[(\d+) (\d+)\/(\d+)\]/g, '($1+$2÷$3)').replace(/\[(\d+)\/(\d+)\]/g, '($1÷$2)')
    .replace(/[＋（）－]/g, c => ({'＋': '+', '－': '-', '（': '(', '）': ')'})[c]).replace(/\s/g, '');
  let i = 0;
  const atom = () => { if (s[i] === '(') { i++; const v = add(); if (s[i++] !== ')') throw 0; return v; } const m = /^\d+(\.\d+)?/.exec(s.slice(i)); if (!m) throw 0; i += m[0].length; return Number(m[0]); };
  const times = () => { let v = atom(); while ('×÷'.includes(s[i] ?? ' ')) { const op = s[i++], w = atom(); v = op === '×' ? v * w : v / w; } return v; };
  const add = () => { let v = times(); while ('+-'.includes(s[i] ?? ' ')) { const op = s[i++], w = times(); v = op === '+' ? v + w : v - w; } return v; };
  try { const v = add(); return i === s.length ? v : null; } catch { return null; }
}
function wrongSum(line) {
  // A truncated decimal is approximate, and is checked by the independent solver.
  if (/……/.test(line)) return false;
  const parts = line.split('＝'), run = '[\\d.\\s＋－×÷（）()\\[\\]/]';
  for (let k = 0; k + 1 < parts.length; k++) {
    const left = new RegExp(`${run}*$`).exec(parts[k])[0].trim(), right = new RegExp(`^${run}*`).exec(parts[k + 1])[0].trim();
    const rest = /^\s*[，]?\s*餘(?:數是)?\s*(\d+)/.exec(parts[k + 1].slice(parts[k + 1].indexOf(right) + right.length));
    if (!/[＋－×÷]/.test(left + right)) continue;
    if (rest) { const [a, b] = left.split('÷').map(Number); if (a !== b * Number(right) + Number(rest[1]) || Number(rest[1]) >= b) return true; continue; }
    const a = valueOf(left);
    let b = valueOf(right);
    if (b !== null && parts[k + 1].slice(parts[k + 1].indexOf(right) + right.length).startsWith('%')) b /= 100;
    if (a !== null && b !== null && Math.abs(a - b) > 1e-9) return true;
    sums += a !== null && b !== null ? 1 : 0;
  }
  const said = /(\d+) ÷ (\d+)，商(?:是)? ?(\d+)，餘(?:數是)? ?(\d+)/.exec(line);
  return Boolean(said) && Number(said[1]) !== said[2] * said[3] + Number(said[4]);
}
let cases = 0, sums = 0;
const blindHits = new Map();
const ids = new Set();
for (const topic of topics) {
  const ours = MATH_TEMPLATES.filter(t => t.topic === topic.id);
  if (topic.grade <= 4) for (const [kind, n] of Object.entries(NEED)) if (ours.filter(t => t.kind === kind).length < n) fail(topic.id, `needs ${n} ${kind}`);
  for (const t of ours) {
    if (ids.has(t.id)) fail(t.id, 'duplicate id'); ids.add(t.id);
    if ((topic.grade <= 4 && !t.id.startsWith(`${topic.id}-${t.kind[0]}`)) || !Object.hasOwn(MATH_KINDS, t.kind) || !t.evidence) fail(t.id, 'id, kind or evidence');
    const looks = new Set(), runs = only ? 300 : 400;
    for (let i = 0; i < runs; i++) {
      let data;
      try { data = t.build(random(seedOf(i), t.id)); } catch (error) { fail(t.id, `throws ${error.message}`); break; }
      if (!same(data, t.build(random(seedOf(i), t.id)))) fail(t.id, 'not repeatable');
      cases++;
      looks.add(JSON.stringify([data.context, data.figure, data.items.map(x => [x.prompt, x.figure, x.response])]));
      if (!Array.isArray(data.items) || !data.items.length || data.items.length > 3) { fail(t.id, 'item count'); break; }
      if (/undefined|NaN|\bnull\b|\[object|\$\{/.test(JSON.stringify([data.context ?? '', data.items.map(x => [x.prompt, x.solution, x.accepts, x.mistake, x.response, x.answer])]))) fail(t.id, 'broken text');
      if (/-\d/.test(JSON.stringify([data.context ?? '', data.items.map(x => [x.prompt, x.solution, x.accepts, x.mistake])]))) fail(t.id, 'negative number');
      for (const x of data.items) {
        const r = x.response, a = x.answer;
        if (answerKind(r) !== a?.kind) { fail(t.id, 'response and answer kinds'); continue; }
        if (x.points !== 10 || x.rubric.reduce((n, y) => n + y.points, 0) !== 10) fail(t.id, 'rubric is not 10 points');
        if (/\d+ ?分(?!鐘|成|裝|別|類|給|到|在|的|一|公)/.test([x.accepts, x.mistake].join()) && !/clock|time/.test(topic.id)) fail(t.id, 'points written in accepts or mistake');
        for (const line of x.solution) if (wrongSum(line)) fail(t.id, `wrong sum: ${line.replace(/\d+/g, 'N')}`);
        if (a.kind === 'choice') {
          if (new Set(r.options.map(o => /^[^和]+和[^和]+$/.test(o) ? o.split('和').sort().join('和') : o)).size !== r.options.length) fail(t.id, 'same option twice');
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
      if (!only && (topic.grade >= 5 || SOLVERS[solverFor(topic.id)])) {
        const block = structuredClone({context: data.context, figure: data.figure, items: data.items.map(({prompt, figure, response}) => ({prompt, ...(figure ? {figure} : {}), response}))});
        const solve = value => topic.grade >= 5 ? solveUpper(t.id, value) : SOLVERS[solverFor(topic.id)](value);
        let found; try { found = solve(block); } catch (error) { found = null; fail(t.id, `solver error ${error.message}`); }
        // A question about a picture or table must need it: without the picture the solver may not find the answer.
        if (t.kind === 'data' && i < 60) {
          let blind; try { blind = solve({...block, figure: null, items: block.items.map(({figure, ...x}) => x)}); } catch { blind = null; }
          data.items.forEach((x, k) => { if (same(blind?.[k], x.answer)) blindHits.set(`${t.id}#${k + 1}`, (blindHits.get(`${t.id}#${k + 1}`) || 0) + 1); });
        }
        data.items.forEach((x, k) => {
          const got = found?.[k];
          if (!got) return fail(t.id, 'solver does not know this question');
          if (x.answer.kind === 'coinsum') { if (got.target !== x.answer.target) fail(t.id, 'solver disagrees'); }
          else if (x.answer.kind === 'draw') { if (got.kind !== 'draw' || (topic.grade >= 5 ? got.example !== x.answer.example : got.valid !== true)) fail(t.id, 'solver disagrees'); }
          else if (got.kind === 'fraction' && x.answer.kind === 'fraction' ? got.numerator * x.answer.denominator !== x.answer.numerator * got.denominator : !same(got, x.answer)) fail(t.id, `solver disagrees: ${JSON.stringify(got)} / ${JSON.stringify(x.answer)} / ${x.prompt.slice(0, 40)}`);
        });
      }
    }
    if (looks.size < 4) fail(t.id, `only ${looks.size} different questions`);
    else if (looks.size < 12) console.log(`note ${t.id}: ${looks.size} different questions`);
  }
}
for (const [where, n] of blindHits) if (n > 48) fail(where, `answered without its picture or table ${n} of 60 times`);
console.log(`templates ${ids.size}, cases ${cases}, sums checked ${sums}`);

if (!only) {
  let papers = 0;
  const make = (config, i, where) => {
    try {
      const exam = generateMathExam(config, seedOf(i)); papers++;
      if (checkMathExam(exam).length) fail(where, 'paper check');
      if (!same(exam, generateMathExam(config, seedOf(i)))) fail(where, 'paper is not repeatable');
      const student = JSON.stringify(studentView(exam));
      for (const word of ['"answer"', '"solution"', '"rubric"', '"mistake"', '"accepts"', '"seed"', '"templateId"', '"evidence"']) if (student.includes(word)) fail(where, `student paper has ${word}`);
    } catch (error) { if (!(config.grade >= 5 && ['NOT_ENOUGH', 'NO_UNITS'].includes(error.code))) fail(where, `${error.code || error.message} ${error.maxCount ?? ''}`); }
  };
  for (const b of MATH_TEXTBOOKS.filter(mine)) {
    const base = {publisher: b.publisher, grade: b.grade};
    // One unit alone: 100 papers, half with 10 questions and half with 20, over every level.
    for (const u of b.units) for (let i = 0; i < 100; i++) make({...base, units: [u.id], count: i % 2 ? 20 : 10, level: Object.keys(MATH_LEVELS)[i % 4 ^ (i >> 2) % 4]}, i, `${b.publisher} ${b.grade} ${u.id}`);
    // The first half (midterm) and the whole semester, every length and level.
    for (const units of [b.units.slice(0, Math.ceil(b.units.length / 2)), b.units]) for (const count of MATH_COUNTS) for (const level of Object.keys(MATH_LEVELS)) for (let i = 0; i < 5; i++) make({...base, units: units.map(u => u.id), count, level}, i, `${b.publisher} ${b.grade}-${b.semester} ${units.length} units ${count} ${level}`);
  }
  console.log(`papers ${papers}`);
}
for (const [what, n] of problems) console.log(`FAIL ${what} (${n})`);
if (problems.size) process.exit(1);
console.log('PASS');
