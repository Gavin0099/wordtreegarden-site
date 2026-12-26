// Picks idiom questions from the reviewed bank. The same bank version, settings and seed always give the same paper.
export const IDIOM_ENGINE_VERSION = 'idiom-r1.0';
export const IDIOM_BANDS = Object.freeze({low: '低年級', middle: '中年級', high: '高年級'});
export const IDIOM_KINDS = Object.freeze({fill: '看注音寫國字', meaning: '選出正確的意思', context: '選出適合的成語'});
export const IDIOM_COUNTS = Object.freeze([5, 10, 15, 20]);
export const IDIOM_THEMES = Object.freeze(['生活', '情緒', '行為', '合作', '學習', '觀察', '品德', '處事']);
const BANDS = Object.keys(IDIOM_BANDS), KINDS = Object.keys(IDIOM_KINDS), LETTERS = 'LMH', GAP = '（　　）';

export class IdiomError extends Error {
  constructor(code, maxCount) { super(code); this.code = code; if (maxCount !== undefined) this.maxCount = maxCount; }
}
const listOf = (value, allowed) => Array.isArray(value) && new Set(value).size === value.length && value.every(x => allowed.includes(x));
function normalize(config) {
  if (!config || Object.keys(config).sort().join() !== 'band,count,kinds,themes' || !BANDS.includes(config.band) || !IDIOM_COUNTS.includes(config.count)
    || !listOf(config.kinds, KINDS) || !listOf(config.themes, IDIOM_THEMES)) throw new IdiomError('BAD_CONFIG');
  if (!config.kinds.length) throw new IdiomError('NO_KINDS');
  const themes = IDIOM_THEMES.filter(x => config.themes.includes(x));
  // Every theme ticked is the same choice as no theme ticked, so both must give the same paper.
  return {band: config.band, kinds: KINDS.filter(x => config.kinds.includes(x)), themes: themes.length === IDIOM_THEMES.length ? [] : themes, count: config.count};
}
export function newIdiomSeed() { return crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8, '0'); }

const mask = (all, chosen) => all.reduce((sum, value, i) => sum + (chosen.includes(value) ? 1 << i : 0), 0);
export function encodePaperCode(bankVersion, config, seed) {
  const c = normalize(config);
  if (!/^[0-9a-f]{8}$/.test(seed)) throw new IdiomError('BAD_SEED');
  const themes = mask(IDIOM_THEMES, c.themes.length ? c.themes : IDIOM_THEMES);
  return `C${bankVersion}-${LETTERS[BANDS.indexOf(c.band)]}${mask(KINDS, c.kinds)}${String(c.count).padStart(2, '0')}${themes.toString(16).padStart(2, '0')}-${seed}`;
}
export function decodePaperCode(code, bankVersion) {
  const m = /^C([1-9]\d{0,5})-([LMH])([1-7])(05|10|15|20)([0-9a-f]{2})-([0-9a-f]{8})$/.exec(code);
  if (!m || m[5] === '00') throw new IdiomError('BAD_CODE');
  if (Number(m[1]) !== bankVersion) throw new IdiomError('OLD_VERSION');
  const pick = (all, bits) => all.filter((_, i) => bits & 1 << i);
  return {config: normalize({band: BANDS[LETTERS.indexOf(m[2])], kinds: pick(KINDS, Number(m[3])), themes: pick(IDIOM_THEMES, parseInt(m[5], 16)), count: Number(m[4])}), seed: m[6]};
}

// Returns a shuffle function that repeats exactly for the same text.
function shuffler(text) {
  let state = 2166136261;
  for (const c of text) state = Math.imul(state ^ c.codePointAt(0), 16777619) >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ state >>> 15, state | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return (t ^ t >>> 14) >>> 0;
  };
  return list => {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) { const j = next() % (i + 1); [copy[i], copy[j]] = [copy[j], copy[i]]; }
    return copy;
  };
}
const template = (entry, kind) => entry.questionTemplates.find(t => t.type === kind);

// Splits the count over the kinds. A word the child must write may not be printed as a choice on the same paper.
function choose(pool, kinds, count, shuffle) {
  const need = Object.fromEntries(kinds.map((kind, i) => [kind, Math.floor(count / kinds.length) + (i < count % kinds.length ? 1 : 0)]));
  if (pool.length < count) return null;
  for (let attempt = 0; attempt < 60; attempt++) {
    const order = shuffle(pool), picked = {fill: [], meaning: [], context: []}, shown = new Set(), used = new Set();
    if (need.fill && need.context) {
      // Take context questions that add the fewest new printed words, starting from a random one.
      while (picked.context.length < need.context) {
        const best = order.filter(e => !used.has(e)).map(e => [template(e, 'context').options.filter(o => !shown.has(o)).length, e]).sort((a, b) => a[0] - b[0]);
        const entry = picked.context.length ? best[0][1] : order[0];
        picked.context.push(entry); used.add(entry); template(entry, 'context').options.forEach(o => shown.add(o));
      }
      picked.fill = order.filter(e => !used.has(e) && !shown.has(e.term)).slice(0, need.fill);
      if (picked.fill.length < need.fill) continue;
      picked.fill.forEach(e => used.add(e));
    }
    for (const kind of kinds) if (!picked[kind].length) { picked[kind] = order.filter(e => !used.has(e)).slice(0, need[kind]); picked[kind].forEach(e => used.add(e)); }
    return kinds.map(kind => ({kind, entries: shuffle(picked[kind])}));
  }
  return null;
}

const freeze = value => { if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); } return value; };
export function generateIdiomPaper(bank, bankVersion, config, seed) {
  const c = normalize(config), paperId = encodePaperCode(bankVersion, c, seed);
  const shuffle = shuffler([IDIOM_ENGINE_VERSION, bankVersion, seed, JSON.stringify(c)].join('|'));
  const pool = bank.filter(e => e.gradeBand === c.band && (!c.themes.length || e.themeTags.some(t => c.themes.includes(t))));
  const chosen = choose(pool, c.kinds, c.count, shuffle);
  if (!chosen) {
    let max = Math.min(pool.length, c.count - 1);
    while (max && !choose(pool, c.kinds, max, shuffle)) max--;
    throw new IdiomError('NOT_ENOUGH', max);
  }
  const reading = new Map(bank.map(e => [e.term, e.zhuyin]));
  let number = 0;
  const sections = chosen.map(({kind, entries}) => {
    const items = entries.map(entry => {
      const t = template(entry, kind);
      const item = {number: ++number, idiomId: entry.idiomId, contentVersion: entry.contentVersion, questionId: t.id, term: entry.term, zhuyin: entry.zhuyin.slice(), explanation: t.explanation, meaning: entry.originalMeaning};
      if (kind === 'fill') {
        const blanks = t.blanks.slice().sort();
        return {...item, sentence: t.sentence, ...t.zhuyin && {textZhuyin: t.zhuyin.slice()}, blanks, answer: blanks.map(i => entry.term[i]), answerText: blanks.map(i => entry.term[i]).join('、')};
      }
      const order = shuffle(t.options.map((_, i) => i));
      return {...item, ...kind === 'context' && {prompt: t.prompt}, ...t.zhuyin && (kind === 'context' ? {textZhuyin: t.zhuyin.slice()} : {optionZhuyin: order.map(i => t.zhuyin[i].slice())}), options: order.map(i => t.options[i]), answer: order.indexOf(t.answer), answerText: t.options[t.answer]};
    });
    // Three or more questions never all have the same answer position.
    if (kind !== 'fill' && items.length > 2 && items.every(x => x.answer === items[0].answer)) {
      const last = items.at(-1), to = (last.answer + 1) % 3;
      for (const list of [last.options, last.optionZhuyin]) if (list) [list[last.answer], list[to]] = [list[to], list[last.answer]];
      last.answer = to;
    }
    if (kind === 'context') for (const item of items) item.optionZhuyin = item.options.map(o => reading.get(o).slice());
    return {kind, items};
  });
  return freeze({schema: 1, engineVersion: IDIOM_ENGINE_VERSION, bankVersion, paperId, seed, config: c, sections});
}

// Only what the child needs. Answers, explanations, meanings and idiom ids stay out.
export function studentView(paper) {
  const item = {
    fill: ({number, sentence, term, zhuyin, blanks, textZhuyin}) => {
      const [before, after] = sentence.split(term);
      return {number, before, after, characters: [...term].map((c, i) => blanks.includes(i) ? null : c), zhuyin, ...textZhuyin && {beforeZhuyin: textZhuyin.slice(0, before.length), afterZhuyin: textZhuyin.slice(before.length + 4)}};
    },
    meaning: ({number, term, zhuyin, options, optionZhuyin}) => ({number, term, zhuyin, options, ...optionZhuyin && {optionZhuyin}}),
    context: ({number, prompt, options, optionZhuyin, textZhuyin}) => ({number, prompt, options, optionZhuyin, ...textZhuyin && {textZhuyin}}),
  };
  return freeze(structuredClone({paperId: paper.paperId, config: paper.config, sections: paper.sections.map(s => ({kind: s.kind, items: s.items.map(item[s.kind])}))}));
}

// Grades 1–2 read every word with zhuyin beside it: one reading for each character, '' for punctuation.
const SOUND = /^˙?[ㄅ-ㄩ]{1,3}[ˊˇˋ]?$/;
function readingsFit(entry, value, zhuyin) {
  const at = String(value).indexOf(entry.term);
  return Array.isArray(zhuyin) && zhuyin.length === value.length && [...value].every((c, i) => /\p{Script=Han}/u.test(c) ? SOUND.test(zhuyin[i]) : zhuyin[i] === '')
    && (at < 0 || entry.zhuyin.every((z, i) => zhuyin[at + i] === z));
}
const pairs = term => [0, 1, 2].map(i => term.slice(i, i + 2));
const text = value => typeof value === 'string' && value.trim() !== '' && !/[A-Za-z0-9<>]/.test(value);
// Lists every problem in the bank. An empty list means it can be used. `known` holds the idioms that choices may use.
export function validateBank(bank, known = bank) {
  const out = [], seen = new Set(), bandOf = new Map(known.map(e => [e.term, e.gradeBand]));
  const unique = (value, add, what) => { if (seen.has(value)) add(what); seen.add(value); };
  for (const e of bank) {
    const add = why => out.push(`${e.idiomId}: ${why}`), term = String(e.term);
    if (!/^idm-\d{3}$/.test(e.idiomId)) add('bad id');
    unique(e.idiomId, add, 'duplicate id'); unique(term, add, 'duplicate term');
    if (!/^\p{Script=Han}{4}$/u.test(term)) add('term is not four characters');
    if (e.zhuyin?.length !== 4 || e.zhuyin.some(z => !SOUND.test(z))) add('bad zhuyin');
    if (!Number.isInteger(e.contentVersion) || e.contentVersion < 1) add('bad version');
    if (!BANDS.includes(e.gradeBand)) add('bad band');
    if (!listOf(e.themeTags, IDIOM_THEMES) || !e.themeTags.length) add('bad theme');
    if (![1, 2, 3].includes(e.difficulty)) add('bad difficulty');
    if (!e.sourceRef?.name || !e.sourceRef.entryId || !/^https:\/\/dict\.idioms\.moe\.edu\.tw\//.test(e.sourceRef.url) || !/^\d{4}-\d{2}-\d{2}$/.test(e.sourceRef.checkedAt)) add('no source');
    if (!e.curriculumRefs?.length || e.curriculumRefs.some(x => !/^([1-6]|[A-C][a-e])-[ⅠⅡⅢ]-\d{1,2}$/.test(x))) add('bad curriculum code');
    if (!text(e.originalMeaning) || pairs(term).some(p => e.originalMeaning.includes(p))) add('meaning missing or repeats the idiom');
    if (!e.originalExamples?.length || e.originalExamples.some(x => !text(x) || !x.includes(term))) add('bad example');
    if (KINDS.some(kind => e.questionTemplates?.filter(t => t.type === kind).length !== 1) || e.questionTemplates.length !== 3) { add('needs one question of each kind'); continue; }
    for (const t of e.questionTemplates) {
      unique(t.id, add, 'duplicate question id');
      if (!text(t.explanation)) add('bad explanation');
      const [texts, sounds] = t.type === 'meaning' ? [t.options, t.zhuyin] : [[t.sentence ?? t.prompt], [t.zhuyin]];
      if (e.gradeBand === 'low' ? !Array.isArray(sounds) || sounds.length !== texts?.length || !texts.every((x, i) => typeof x === 'string' && readingsFit(e, x, sounds[i])) : t.zhuyin !== undefined) add('zhuyin does not fit the text');
      // 爸爸, 媽媽, 哥哥 ...: the second character has a neutral tone, the same rule as the lesson stories.
      if (e.gradeBand === 'low' && texts?.some((x, i) => [...String(x)].some((c, k, all) => c === all[k - 1] && '爸媽爺奶哥弟姐妹'.includes(c) && !sounds?.[i]?.[k]?.startsWith('˙')))) add('a family word needs a neutral tone');
      if (t.type === 'fill') {
        if (!text(t.sentence) || t.sentence.split(term).length !== 2) add('fill sentence needs the idiom once');
        if (t.blanks?.length !== 2 || t.blanks.some(i => ![0, 1, 2, 3].includes(i)) || term[t.blanks[0]] === term[t.blanks[1]]) add('bad blanks');
        if (t.blanks?.some(i => t.sentence?.replace(term, '').includes(term[i]))) add('a character to write is printed in its own sentence');
        continue;
      }
      if (t.options?.length !== 3 || new Set(t.options).size !== 3 || !t.options.every(text)) add('needs three different choices');
      if (![0, 1, 2].includes(t.answer)) { add('bad answer'); continue; }
      if (t.type === 'meaning') { if (pairs(term).some(p => t.options?.[t.answer]?.includes(p))) add('choice repeats the idiom'); continue; }
      if (!text(t.prompt) || t.prompt.split(GAP).length !== 2) add('context needs one gap');
      if (pairs(term).some(p => t.prompt?.includes(p))) add('context gives the answer away');
      if (t.options?.[t.answer] !== term) add('context answer is not the idiom');
      if (t.options?.some(o => bandOf.get(o) !== e.gradeBand)) add('context choice from another band');
    }
  }
  return out;
}
