import {MATH_UNITS, MATH_TEMPLATES} from './math-templates.js';
import {MATH_CURRICULUM} from './math-curriculum.js';

export const MATH_ENGINE_VERSION = 'math-r1.0';
export class MathExamError extends Error {
  constructor(code, missing) {
    super(code);
    this.name = 'MathExamError';
    this.code = code;
    if (missing) this.missing = missing;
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
function hash(seed, config) {
  let state = 2166136261;
  for (const c of seed + JSON.stringify(config) + MATH_ENGINE_VERSION) state = Math.imul(state ^ c.charCodeAt(0), 16777619) >>> 0;
  return state;
}
function random(seed, config) {
  let state = hash(seed, config);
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
function normalize(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c) || ![Object.prototype, null].includes(Object.getPrototypeOf(c))) throw new MathExamError('BAD_CONFIG');
  const keys = Reflect.ownKeys(c);
  if (keys.length !== 3 || keys.some(k => !['grade', 'mode', 'units'].includes(k) || !Object.hasOwn(Object.getOwnPropertyDescriptor(c, k), 'value')) || ![1, 2].includes(c.grade) || !['unit', 'mixed'].includes(c.mode) || !Array.isArray(c.units) || Object.getPrototypeOf(c.units) !== Array.prototype || c.units.length > 20) throw new MathExamError('BAD_CONFIG');
  if (!c.units.length) throw new MathExamError('NO_UNITS');
  const known = MATH_UNITS.filter(u => u.grade === c.grade).map(u => u.id);
  if (Object.keys(c.units).length !== c.units.length || c.units.some((u, i) => !Object.hasOwn(Object.getOwnPropertyDescriptor(c.units, String(i)), 'value') || typeof u !== 'string' || u.length > 100 || !known.includes(u)) || new Set(c.units).size !== c.units.length || Reflect.ownKeys(c.units).some(k => k !== 'length' && !(typeof k === 'string' && /^(0|[1-9]\d*)$/.test(k) && Number(k) < c.units.length))) throw new MathExamError('BAD_CONFIG');
  return {grade: c.grade, mode: c.mode, units: [...c.units].sort(), difficulty: 'standard'};
}
const counts = mode => mode === 'unit' ? {basic: 6, applied: 3, literacy: 1} : {basic: 4, applied: 3, literacy: 2};
function eligible(config) {
  const codes = new Set(MATH_UNITS.filter(u => config.units.includes(u.id)).flatMap(u => u.codes));
  return MATH_TEMPLATES.filter(t => t.grade === config.grade && config.units.includes(t.unit) && [...t.curriculumCodes, ...t.prerequisiteCodes].every(c => codes.has(c)));
}
// Pass rng to vary which templates are used; whether a paper is possible does not depend on the order.
function allocation(config, rng) {
  const units = rng ? rng.shuffle(config.units) : config.units;
  const available = rng ? rng.shuffle(eligible(config)) : eligible(config), limits = counts(config.mode), slots = Object.entries(limits).flatMap(([kind, n]) => Array(n).fill(kind));
  if (Object.entries(limits).some(([k, n]) => available.filter(t => t.kind === k).length * (k === 'literacy' ? 1 : 2) < n) || config.units.some(u => !available.some(t => t.unit === u))) return null;
  const used = new Map(), covered = new Set(), result = [];
  function search(i) {
    if (i === slots.length) return config.units.every(u => covered.has(u));
    const kind = slots[i];
    const order = [...units.slice(i % units.length), ...units.slice(0, i % units.length)];
    for (const unit of order) {
      const options = available.filter(t => t.kind === kind && t.unit === unit && (used.get(t.id) || 0) < (kind === 'literacy' ? 1 : 2)).sort((a, b) => (used.get(a.id) || 0) - (used.get(b.id) || 0));
      for (const t of options) {
        const n = used.get(t.id) || 0, had = covered.has(unit);
        used.set(t.id, n + 1); covered.add(unit); result.push(t);
        if (search(i + 1)) return true;
        result.pop(); used.set(t.id, n); if (!had) covered.delete(unit);
      }
    }
    return false;
  }
  return search(0) ? result : null;
}
function missing(config) {
  const pool = MATH_UNITS.filter(u => u.grade === config.grade && !config.units.includes(u.id)).map(u => u.id).sort();
  let found = null;
  for (let size = 1; size <= pool.length && !found; size++) {
    function choose(start, chosen) {
      if (chosen.length === size) {
        if (allocation({...config, units: [...config.units, ...chosen].sort()})) found = [...chosen];
        return;
      }
      for (let i = start; i < pool.length && !found; i++) choose(i + 1, [...chosen, pool[i]]);
    }
    choose(0, []);
  }
  const available = eligible(config), limit = counts(config.mode);
  const kind = Object.keys(limit).find(k => available.filter(t => t.kind === k).length * (k === 'literacy' ? 1 : 2) < limit[k]) || 'unit';
  return {kind, needUnits: found || []};
}
function visible(b) {
  const stable = x => Array.isArray(x) ? x.map(stable) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, stable(x[k])])) : x;
  return JSON.stringify(stable([b.context, b.figure, b.items.map(i => [i.prompt, i.figure || null, i.response])]));
}
export function generateMathExam(input, seed) {
  const config = normalize(input);
  if (typeof seed !== 'string' || !/^[0-9a-f]{8}$/.test(seed)) throw new MathExamError('BAD_SEED');
  const rng = random(seed, config), chosen = allocation(config, rng);
  if (!chosen) throw new MathExamError('NOT_ENOUGH', missing(config));
  const blocks = [], seen = new Set();
  let number = 0;
  for (const t of chosen) {
    let data, key;
    for (let tries = 0; tries < 50; tries++) {
      data = t.build(rng);
      if (config.mode === 'unit' && t.kind === 'literacy') data.items = data.items.slice(0, 2);
      key = visible(data);
      if (!seen.has(key)) break;
      data = null;
    }
    if (!data) throw new MathExamError('NOT_ENOUGH', missing(config));
    seen.add(key);
    const performanceCodes = [...new Set(t.curriculumCodes.flatMap(c => MATH_CURRICULUM.find(x => x.code === c)?.performanceCodes || []))].sort();
    blocks.push({blockId: `b${blocks.length + 1}`, templateId: t.id, templateVersion: t.version, family: t.family, unit: t.unit, kind: t.kind, curriculumCodes: [...t.curriculumCodes], performanceCodes, evidence: t.evidence, context: data.context, figure: data.figure, items: data.items.map(item => ({id: `q${++number}`, number, ...item}))});
  }
  const exam = {schema: 1, engineVersion: MATH_ENGINE_VERSION, examId: `M${config.grade}${config.mode === 'unit' ? 'U' : 'R'}-${hash(seed, config).toString(16).padStart(8, '0')}`, seed, config, title: `${config.grade} 年級數學練習卷`, totalPoints: 100, mix: counts(config.mode), blocks};
  const problems = checkMathExam(exam);
  if (problems.length) throw new Error(`考卷檢查失敗：${problems.join('、')}`);
  return freeze(exam);
}
export function checkMathExam(exam) {
  const problems = [];
  const fail = s => problems.push(s);
  try {
    const c = normalize({grade: exam.config.grade, mode: exam.config.mode, units: exam.config.units});
    const codes = new Set(MATH_UNITS.filter(u => c.units.includes(u.id)).flatMap(u => u.codes));
    const limits = counts(c.mode), seen = new Set(), ids = new Set(), blockIds = new Set(), templates = new Map(), covered = new Set();
    let number = 0, total = 0, previousKind = -1;
    const numeric = v => {
      if (typeof v === 'number' && (!Number.isSafeInteger(v) || v < 0)) fail('數字無效');
      else if (v && typeof v === 'object') Object.values(v).forEach(numeric);
    };
    numeric(exam);
    if (exam.totalPoints !== 100 || exam.schema !== 1 || exam.engineVersion !== MATH_ENGINE_VERSION || exam.config.difficulty !== 'standard') fail('卷首資料');
    for (const kind of Object.keys(limits)) if (exam.mix[kind] !== limits[kind] || exam.blocks.filter(b => b.kind === kind).length !== limits[kind]) fail('題型數');
    for (const b of exam.blocks) {
      const rank = Object.keys(limits).indexOf(b.kind);
      if (rank < previousKind || rank < 0) fail('題型順序');
      previousKind = rank;
      covered.add(b.unit);
      const t = MATH_TEMPLATES.find(x => x.id === b.templateId);
      if (!t || t.unit !== b.unit || t.kind !== b.kind || t.grade !== c.grade || !c.units.includes(b.unit) || !t.prerequisiteCodes.every(x => codes.has(x)) || JSON.stringify(t.curriculumCodes) !== JSON.stringify(b.curriculumCodes)) fail('範本');
      if (blockIds.has(b.blockId) || b.blockId !== `b${blockIds.size + 1}`) fail('題組編號');
      blockIds.add(b.blockId);
      const performance = [...new Set(b.curriculumCodes.flatMap(code => MATH_CURRICULUM.find(x => x.code === code)?.performanceCodes || []))].sort();
      if (JSON.stringify(performance) !== JSON.stringify(b.performanceCodes)) fail('表現碼');
      if (!b.curriculumCodes.every(x => codes.has(x))) fail('課綱');
      const n = (templates.get(b.templateId) || 0) + 1; templates.set(b.templateId, n);
      if (n > (b.kind === 'literacy' ? 1 : 2)) fail('範本重複');
      const key = visible(b); if (seen.has(key)) fail('題目重複'); seen.add(key);
      if (b.items.length !== (b.kind === 'literacy' ? (c.mode === 'unit' ? 2 : 3) : 1)) fail('小題數');
      for (const item of b.items) {
        number++; total += item.points;
        if (item.number !== number || item.id !== `q${number}` || ids.has(item.id)) fail('題號');
        ids.add(item.id);
        if (item.points !== (b.kind === 'literacy' ? 5 : 10) || !Array.isArray(item.rubric) || item.rubric.some(r => !Number.isSafeInteger(r.points) || r.points < 0) || item.rubric.reduce((s, r) => s + r.points, 0) !== item.points) fail('配分');
        const r = item.response, a = item.answer;
        if (!r || !a || ({number: 'number', vertical: 'number', compare: 'compare', choice: 'choice', order: 'order', coins: 'coinsum'})[r.type] !== a.kind) { fail('答案型別'); continue; }
        if (a.kind === 'number' && !Number.isSafeInteger(a.value)) fail('答案');
        if (a.kind === 'compare' && !['>', '<', '='].includes(a.value)) fail('答案');
        if (a.kind === 'choice' && (!Array.isArray(r.options) || !Array.isArray(a.indexes) || !a.indexes.length || a.indexes.some((x, i) => !Number.isSafeInteger(x) || x < 0 || x >= r.options.length || (i && x <= a.indexes[i - 1])) || (!r.multi && a.indexes.length !== 1))) fail('選項');
        if (a.kind === 'order' && (!Array.isArray(a.values) || a.values.length !== r.count || a.values.some(x => !Number.isSafeInteger(x) || x < 0))) fail('順序答案');
        if (a.kind === 'coinsum') {
          const coins = [...r.coins];
          if (!Array.isArray(a.example) || a.example.some(x => { const i = coins.indexOf(x); if (i < 0) return true; coins.splice(i, 1); return false; }) || a.example.reduce((s, x) => s + x, 0) !== a.target) fail('錢幣答案');
        }
      }
    }
    if (total !== 100 || number !== (c.mode === 'unit' ? 11 : 13) || c.units.some(u => !covered.has(u))) fail('總分或單元');
  } catch { fail('格式錯誤'); }
  return problems;
}
export function studentView(exam) {
  const {schema, engineVersion, examId, config, title, totalPoints, mix} = exam;
  const blocks = exam.blocks.map(b => ({context: b.context, figure: b.figure, items: b.items.map(({prompt, figure, response, points, number, id, work}) => ({prompt, ...(figure === undefined ? {} : {figure}), response, points, number, id, work}))}));
  return freeze(structuredClone({schema, engineVersion, examId, config, title, totalPoints, mix, blocks}));
}
