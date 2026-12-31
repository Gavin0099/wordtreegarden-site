import {MATH_TEMPLATES} from './math-templates.js';
import {MATH_TOPICS} from './math-topics.js';
import {MATH_PUBLISHERS, mathUnits} from './math-textbooks.js';
import {MATH_CURRICULUM} from './math-curriculum.js';

export const MATH_ENGINE_VERSION = 'math-r3.0';
export const MATH_KINDS = Object.freeze({basic: '基礎題', applied: '生活應用題', data: '看圖與資料題', reason: '推理題'});
export const MATH_GRADES = Object.freeze([1, 2, 3, 4, 5, 6]);
export const MATH_COUNTS = Object.freeze([10, 20, 30, 40]);
// Share of each kind out of 10. Difficulty changes the mix of question kinds, not the number range of the grade.
export const MATH_LEVELS = Object.freeze({
  easy: {name: '基礎', mix: [6, 3, 1, 0]}, mixed: {name: '混合', mix: [4, 3, 2, 1]},
  medium: {name: '進階', mix: [3, 3, 2, 2]}, hard: {name: '挑戰', mix: [2, 3, 2, 3]},
});
const MAX_USES = 4;
export class MathExamError extends Error {
  constructor(code, maxCount) {
    super(code);
    this.name = 'MathExamError';
    this.code = code;
    if (maxCount !== undefined) this.maxCount = maxCount;
  }
}
export function newMathSeed() {
  const a = new Uint32Array(1);
  globalThis.crypto.getRandomValues(a);
  return a[0].toString(16).padStart(8, '0');
}
function freeze(v) {
  if (v && typeof v === 'object' && !Object.isFrozen(v)) {
    Object.values(v).forEach(freeze);
    Object.freeze(v);
  }
  return v;
}
function hash(text) {
  let state = 2166136261;
  for (const c of text) state = Math.imul(state ^ c.charCodeAt(0), 16777619) >>> 0;
  return state;
}
function paperId(exam) {
  const content = {config: exam.config, blocks: exam.blocks.map(b => ({kind: b.kind, context: b.context, figure: b.figure,
    items: b.items.map(({number, prompt, figure, response, work, points, answer}) => ({number, prompt, figure, response, work, points, answer}))}))};
  const json = JSON.stringify(content, (key, value) => value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(Object.keys(value).sort().map(k => [k, value[k]])) : value);
  return `M${exam.config.grade}-${hash(json).toString(16).padStart(8, '0')}`;
}
// Exported for tests: the same number source the exam uses.
export function random(seed, config) {
  let state = hash(seed + JSON.stringify(config) + MATH_ENGINE_VERSION);
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return (t ^ t >>> 14) >>> 0;
  }
  const rng = {
    int(min, max) {
      const span = max - min + 1, limit = Math.floor(4294967296 / span) * span;
      let x;
      do { x = next(); } while (x >= limit);
      return min + x % span;
    },
    pick(a) { return a[rng.int(0, a.length - 1)]; },
    shuffle(a) {
      const b = [...a];
      for (let i = b.length - 1; i > 0; i--) {
        const j = rng.int(0, i);
        [b[i], b[j]] = [b[j], b[i]];
      }
      return b;
    },
    sample(a, n) { return rng.shuffle(a).slice(0, n); }
  };
  return rng;
}
const KEYS = ['count', 'grade', 'level', 'publisher', 'units'];
function normalize(c) {
  const bad = () => { throw new MathExamError('BAD_CONFIG'); };
  if (!c || typeof c !== 'object' || Array.isArray(c) || JSON.stringify(Object.keys(c).sort()) !== JSON.stringify(KEYS)) bad();
  const {publisher, grade, level, count, units} = c;
  if (!MATH_PUBLISHERS.some(p => p.id === publisher) || !MATH_GRADES.includes(grade) || !Object.hasOwn(MATH_LEVELS, level) || !MATH_COUNTS.includes(count) || !Array.isArray(units)) bad();
  if (!units.length) throw new MathExamError('NO_UNITS');
  const known = mathUnits(publisher, grade).map(u => u.id);
  if (new Set(units).size !== units.length || [...units].some(u => !known.includes(u))) bad();
  if (grade >= 5 && !mathUnits(publisher, grade).some(u => units.includes(u.id) && u.topics.length)) throw new MathExamError('NO_UNITS');
  return {publisher, grade, level, count, units: known.filter(u => units.includes(u))};
}
const topicsOf = config => [...new Set(mathUnits(config.publisher, config.grade).filter(u => config.units.includes(u.id)).flatMap(u => u.topics))];
const topicOf = id => MATH_TOPICS.find(t => t.id === id);
const templatesByTopic = new Map();
for (const t of MATH_TEMPLATES) {
  if (!templatesByTopic.has(t.topic)) templatesByTopic.set(t.topic, []);
  templatesByTopic.get(t.topic).push(t);
}
const upperCapacity = config => {
  const counts = Object.fromEntries(Object.keys(MATH_KINDS).map(k => [k, 0]));
  for (const topic of topicsOf(config)) for (const t of templatesByTopic.get(topic) ?? []) counts[t.kind]++;
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const limit = [2, 3, MAX_USES].find(n => total * n >= config.count) ?? MAX_USES;
  return {counts, limit};
};
export const mixOf = config => {
  const mix = Object.fromEntries(Object.keys(MATH_KINDS).map((kind, i) => [kind, MATH_LEVELS[config.level].mix[i] * config.count / 10]));
  if (config.grade >= 5) {
    const {counts, limit} = upperCapacity(config);
    let shortfall = 0;
    for (const kind of Object.keys(mix)) {
      const excess = Math.max(0, mix[kind] - counts[kind] * limit);
      mix[kind] -= excess; shortfall += excess;
    }
    for (const kind of ['applied', 'basic', 'reason', 'data']) {
      const add = Math.min(shortfall, counts[kind] * limit - mix[kind]);
      mix[kind] += add; shortfall -= add;
    }
    // Preserve the requested total so an impossible selection fails composition.
    mix.applied += shortfall;
  }
  return mix;
};
function visible(b) {
  return JSON.stringify([b.context, b.figure, b.items.map(i => [i.prompt, i.figure ?? null, i.response])]);
}
// Points for every question, easiest first: they add up to 100 and differ by at most one.
export function pointsFor(count) {
  const low = Math.floor(100 / count), high = 100 - low * count;
  return Array.from({length: count}, (_, i) => low + (i >= count - high ? 1 : 0));
}
// Scale a 10-point rubric with the largest-remainder rule; a step that gets no points is dropped.
export function scaleRubric(rubric, points) {
  const total = rubric.reduce((n, r) => n + r.points, 0);
  const parts = rubric.map((r, i) => ({i, desc: r.desc, points: Math.floor(r.points * points / total), rest: r.points * points % total}));
  let left = points - parts.reduce((n, p) => n + p.points, 0);
  for (const p of [...parts].sort((a, b) => b.rest - a.rest || a.i - b.i)) if (left > 0) { p.points++; left--; }
  return parts.filter(p => p.points).map(({points, desc}) => ({points, desc}));
}
function compose(config, rng, limit = MAX_USES) {
  const mix = mixOf(config), topics = rng.shuffle(topicsOf(config)), blocks = [], seen = new Set(), used = new Map();
  // With many topics, take fewer questions from one figure so that more topics are covered.
  const largest = topics.length > config.count / 2 ? 1 : 3;
  const topicCounts = new Map(topics.map(t => [t, 0]));
  let turn = 0;
  for (const [kind, wanted] of Object.entries(mix)) {
    let left = wanted;
    while (left > 0) {
      let block = null;
      const ordered = config.grade >= 5 ? [...topics].sort((a, b) => topicCounts.get(a) - topicCounts.get(b)) : topics;
      for (let uses = 0; uses < (config.grade >= 5 ? limit : 1) && !block; uses++) for (let step = 0; step < topics.length && !block; step++) {
        const topic = config.grade >= 5 ? ordered[step] : topics[(turn + step) % topics.length];
        const options = rng.shuffle(MATH_TEMPLATES.filter(t => t.topic === topic && t.kind === kind && (config.grade >= 5 ? (used.get(t.id) || 0) === uses : (used.get(t.id) || 0) < MAX_USES))).sort((a, b) => (used.get(a.id) || 0) - (used.get(b.id) || 0));
        for (const t of options) {
          for (let tries = 0; tries < 40 && !block; tries++) {
            const data = t.build(rng), items = data.items.slice(0, Math.min(left, largest)), key = visible({...data, items});
            // The same figure and text must not come back with other questions either.
            const lead = data.context || data.figure ? JSON.stringify([data.context, data.figure]) : key;
            const questions = items.map(item => visible({...data, items: [item]}));
            if (seen.has(key) || (data.items.length > 1 && seen.has(lead)) || (config.grade >= 5 && (new Set(questions).size !== questions.length || questions.some(q => seen.has(q))))) continue;
            seen.add(key); seen.add(lead);
            if (config.grade >= 5) questions.forEach(q => seen.add(q));
            block = {template: t, topic, data: {...data, items}};
          }
          if (block) break;
        }
        if (block) turn += step + 1;
      }
      if (!block) return null;
      used.set(block.template.id, (used.get(block.template.id) || 0) + 1);
      left -= block.data.items.length;
      topicCounts.set(block.topic, topicCounts.get(block.topic) + block.data.items.length);
      blocks.push(block);
    }
  }
  return blocks;
}
function composeWithRetry(config, seed) {
  const start = config.grade >= 5 ? upperCapacity(config).limit : MAX_USES;
  for (let limit = start; limit <= MAX_USES; limit++) {
    const blocks = compose(config, random(seed, config), limit);
    if (blocks) return blocks;
  }
  return null;
}
export function generateMathExam(input, seed) {
  const config = normalize(input);
  if (typeof seed !== 'string' || !/^[0-9a-f]{8}$/.test(seed)) throw new MathExamError('BAD_SEED');
  const chosen = composeWithRetry(config, seed);
  if (!chosen) {
    const smaller = MATH_COUNTS.filter(n => n < config.count && composeWithRetry({...config, count: n}, seed));
    throw new MathExamError('NOT_ENOUGH', smaller.at(-1) ?? 0);
  }
  const exam = assembleMathPaper(config, seed, chosen, mixOf(config));
  const problems = checkMathExam(exam);
  if (problems.length) throw new Error(`考卷檢查失敗：${problems.join('、')}`);
  return exam;
}

// Both paper modes use the same numbering, scoring, student projection and content ID.
export function assembleMathPaper(config, seed, chosen, mix) {
  const points = pointsFor(config.count);
  let number = 0;
  const blocks = chosen.map(({template: t, topic, data}, i) => {
    const curriculumCodes = [...(t.codes ?? topicOf(topic).codes)];
    const performanceCodes = [...new Set(curriculumCodes.flatMap(c => MATH_CURRICULUM.find(x => x.code === c)?.performanceCodes ?? []))].sort();
    return {blockId: `b${i + 1}`, templateId: t.id, templateVersion: t.version, topic, kind: t.kind, curriculumCodes, performanceCodes, evidence: t.evidence, context: data.context, figure: data.figure,
      items: data.items.map(item => { const mine = points[number++]; return {id: `q${number}`, number, ...item, points: mine, rubric: scaleRubric(item.rubric, mine)}; })};
  });
  const exam = {schema: 2, engineVersion: MATH_ENGINE_VERSION, examId: '', seed, config, totalPoints: 100, mix, blocks};
  exam.examId = paperId(exam);
  return freeze(exam);
}

const ANSWER_FOR = {number: 'number', decimal: 'decimal', numbers: 'numbers', compare: 'compare', choice: 'choice', order: 'order', coins: 'coinsum', fraction: 'fraction', draw: 'draw'};
// The kind of answer each response needs. Written division gives a quotient and a remainder; decimals are kept as text ('3.5').
export const answerKind = r => r?.type === 'vertical' ? (r.op === '÷' ? 'numbers' : `${r.a}${r.b}`.includes('.') ? 'decimal' : 'number') : ANSWER_FOR[r?.type];
const DECIMAL = /^(0|[1-9]\d*)(\.\d*[1-9])?$/;
const scaled = x => Math.round(Number(x) * 100);
const natural = n => Number.isSafeInteger(n) && n >= 0;
function checkAnswer({response: r, answer: a}, grade) {
  if (!r || !a || answerKind(r) !== a.kind) return false;
  if (r.type === 'vertical') {
    const [x, y] = [scaled(r.a), scaled(r.b)];
    if (r.op === '÷') return a.values.length === 2 && a.values.every(natural) && r.b > a.values[1] && a.values[0] * r.b + a.values[1] === r.a;
    const got = a.kind === 'decimal' ? DECIMAL.test(a.value) : natural(a.value);
    return got && scaled(a.value) === (r.op === '+' ? x + y : r.op === '×' ? Math.round(x * Number(r.b)) : x - y);
  }
  if (a.kind === 'decimal') return DECIMAL.test(a.value);
  if (a.kind === 'number') return natural(a.value);
  if (a.kind === 'numbers') return a.values.length === r.units.length && a.values.length > 1 && a.values.every(natural);
  if (a.kind === 'compare') return ['>', '<', '='].includes(a.value);
  if (a.kind === 'choice') return new Set(r.options).size === r.options.length && a.indexes.length > 0 && a.indexes.every((x, i) => natural(x) && x < r.options.length && (!i || x > a.indexes[i - 1])) && (r.multi || a.indexes.length === 1);
  if (a.kind === 'order') return a.values.length === r.count && a.values.every(v => typeof v === 'string' ? DECIMAL.test(v) : natural(v));
  if (a.kind === 'fraction') return natural(a.numerator) && a.numerator > 0 && natural(a.denominator) && a.denominator >= (grade >= 5 ? 1 : 2) && (r.form === 'mixed' ? natural(a.whole) && a.whole > 0 && a.numerator < a.denominator : a.whole === undefined);
  if (a.kind === 'draw') return typeof a.example === 'string' && a.example.length > 0;
  const coins = [...r.coins];
  return a.example.every(x => { const i = coins.indexOf(x); if (i < 0) return false; coins.splice(i, 1); return true; }) && a.example.reduce((s, x) => s + x, 0) === a.target;
}
export function checkMathExam(exam) {
  const problems = [], fail = s => problems.push(s);
  try {
    if (exam.examId !== paperId(exam)) fail('考卷編號');
    const config = normalize(exam.config), topics = topicsOf(config), mix = mixOf(config), kinds = Object.keys(MATH_KINDS);
    const points = pointsFor(config.count), seen = new Set(), used = new Map(), counts = Object.fromEntries(kinds.map(k => [k, 0]));
    let number = 0, rank = 0;
    if (exam.schema !== 2 || exam.engineVersion !== MATH_ENGINE_VERSION || exam.totalPoints !== 100 || JSON.stringify(exam.mix) !== JSON.stringify(mix)) fail('卷首資料');
    exam.blocks.forEach((b, i) => {
      const t = MATH_TEMPLATES.find(x => x.id === b.templateId);
      if (!t || t.topic !== b.topic || t.kind !== b.kind || !topics.includes(b.topic)) fail('範圍');
      if (b.blockId !== `b${i + 1}` || kinds.indexOf(b.kind) < rank) fail('題型順序');
      rank = kinds.indexOf(b.kind);
      if (b.curriculumCodes.some(c => MATH_CURRICULUM.find(x => x.code === c)?.grade !== config.grade)) fail('課綱');
      used.set(b.templateId, (used.get(b.templateId) || 0) + 1);
      if (used.get(b.templateId) > MAX_USES) fail('範本重複');
      const key = visible(b); if (seen.has(key)) fail('題目重複'); seen.add(key);
      if (config.grade >= 5) for (const item of b.items) {
        const question = visible({...b, items: [item]});
        if (seen.has(question) && question !== key) fail('題目重複');
        seen.add(question);
      }
      for (const item of b.items) {
        counts[b.kind]++; number++;
        if (item.number !== number || item.id !== `q${number}`) fail('題號');
        if (item.points !== points[number - 1] || item.rubric.reduce((n, r) => n + r.points, 0) !== item.points || item.rubric.some(r => !(r.points > 0) || !r.desc)) fail('配分');
        if (!checkAnswer(item, config.grade)) fail(`答案 ${b.templateId}`);
        if (!item.prompt || !item.solution?.length || !item.accepts || !item.mistake) fail(`欄位 ${b.templateId}`);
      }
    });
    if (number !== config.count || kinds.some(k => counts[k] !== mix[k])) fail('題數');
    if (config.grade < 5 && exam.blocks.length >= topics.length && topics.some(t => !exam.blocks.some(b => b.topic === t))) fail('單元未出題');
    if (config.grade >= 5) {
      const units = mathUnits(config.publisher, config.grade).filter(u => config.units.includes(u.id) && u.topics.length);
      if (exam.blocks.length >= 2 * units.length && units.some(u => !exam.blocks.some(b => u.topics.includes(b.topic)))) fail('單元未出題');
    }
  } catch { fail('格式錯誤'); }
  return problems;
}
// Everything the student paper may use. Answers, rubrics, the seed and template names stay out.
export function studentView(exam) {
  const {schema, engineVersion, examId, config, totalPoints, mix} = exam;
  const blocks = exam.blocks.map(b => ({kind: b.kind, context: b.context, figure: b.figure, items: b.items.map(({prompt, figure, response, points, number, id, work}) => ({prompt, ...(figure === undefined ? {} : {figure}), response, points, number, id, work}))}));
  return freeze(structuredClone({schema, engineVersion, examId, config, totalPoints, mix, blocks}));
}
