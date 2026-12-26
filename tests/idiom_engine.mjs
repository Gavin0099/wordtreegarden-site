// The idiom paper generator: repeatable, no repeats, no leaks, honest limits. Bank and reviews: idiom_content.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {IDIOM_BANK as BANK, IDIOM_BANK_VERSION as VERSION} from '../edu-hub/site/idiom-bank.js';
import {IDIOM_BANDS, IDIOM_COUNTS, IDIOM_KINDS, IDIOM_THEMES, decodePaperCode, encodePaperCode, generateIdiomPaper, newIdiomSeed, studentView} from '../edu-hub/site/idiom-engine.js';

const KINDS = Object.keys(IDIOM_KINDS), BANDS = Object.keys(IDIOM_BANDS);
const MIXES = [1, 2, 3, 4, 5, 6, 7].map(bits => KINDS.filter((_, i) => bits & 1 << i));
const seed = n => (n * 2654435761 >>> 0).toString(16).padStart(8, '0');
const make = (config, s, bank = BANK, version = VERSION) => generateIdiomPaper(bank, version, {themes: [], ...config}, s);
const code = expected => error => error.code === expected;
const byId = new Map(BANK.map(e => [e.idiomId, e]));

test('504 papers are repeatable, complete, inside one band and free of leaks', () => {
  let papers = 0;
  for (const band of BANDS) for (const kinds of MIXES) for (const count of IDIOM_COUNTS) for (let n = 1; n <= 6; n++) {
    const s = seed(papers + n);
    let paper;
    try { paper = make({band, kinds, count}, s); } catch (error) {
      // Writing and choosing alone cannot fill 20 questions without printing an answer. The limit must be true.
      assert.ok(error.code === 'NOT_ENOUGH' && count === 20 && kinds.join() === 'fill,context' && error.maxCount >= 15, `${band} ${kinds} ${count} ${error}`);
      papers++; continue;
    }
    papers++;
    assert.deepEqual(make({band, kinds, count}, s), paper);
    const back = decodePaperCode(paper.paperId, VERSION);
    assert.deepEqual(generateIdiomPaper(BANK, VERSION, back.config, back.seed), paper);
    const items = paper.sections.flatMap(x => x.items);
    assert.deepEqual(items.map(i => i.number), Array.from({length: count}, (_, i) => i + 1));
    assert.equal(new Set(items.map(i => i.idiomId)).size, count, 'an idiom appears twice');
    assert.ok(items.every(i => byId.get(i.idiomId).gradeBand === band), 'an idiom from another band');
    const sizes = paper.sections.map(x => x.items.length);
    assert.deepEqual(paper.sections.map(x => x.kind), kinds); assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 1);
    for (const {kind, items: list} of paper.sections) {
      for (const item of list) {
        const entry = byId.get(item.idiomId), source = entry.questionTemplates.find(t => t.type === kind);
        assert.equal(item.questionId, source.id);
        if (kind === 'fill') assert.deepEqual(item.answer, item.blanks.map(i => entry.term[i]));
        else { assert.equal(item.options[item.answer], source.options[source.answer]); assert.deepEqual([...item.options].sort(), [...source.options].sort()); }
      }
      if (kind !== 'fill' && list.length > 2) assert.ok(new Set(list.map(i => i.answer)).size > 1, 'all answers in one position');
    }
    const student = studentView(paper), sheet = JSON.stringify(student);
    for (const key of ['answer', 'answerText', 'explanation', 'meaning', 'idiomId', 'questionId', 'blanks']) assert.ok(!sheet.includes(`"${key}":`), key);
    for (const item of items) assert.ok(!sheet.includes(item.explanation), 'explanation on the student paper');
    // A word to write may not be printed anywhere on the same paper.
    for (const item of paper.sections.find(x => x.kind === 'fill')?.items ?? []) assert.ok(!sheet.includes(item.term), `${paper.paperId} prints ${item.term}`);
    assert.ok(Object.isFrozen(paper) && Object.isFrozen(items[0]) && Object.isFrozen(student.sections[0].items[0]));
  }
  assert.equal(papers, 504);
});

test('themes narrow the choice and never borrow from other idioms', () => {
  for (const band of BANDS) for (const theme of IDIOM_THEMES) {
    const pool = BANK.filter(e => e.gradeBand === band && e.themeTags.includes(theme)).length, run = () => make({band, kinds: ['meaning'], themes: [theme], count: 5}, seed(9));
    if (pool < 5) assert.throws(run, e => e.code === 'NOT_ENOUGH' && e.maxCount === pool);
    else assert.ok(run().sections[0].items.every(i => byId.get(i.idiomId).themeTags.includes(theme)));
  }
  // Every theme ticked is the same paper as none ticked, so the printed number always finds it again.
  assert.deepEqual(make({band: 'low', kinds: KINDS, themes: [...IDIOM_THEMES], count: 10}, seed(3)), make({band: 'low', kinds: KINDS, count: 10}, seed(3)));
  assert.deepEqual(make({band: 'low', kinds: [...KINDS].reverse(), count: 10}, seed(3)), make({band: 'low', kinds: KINDS, count: 10}, seed(3)));
});

test('different seeds and bank versions give different papers', () => {
  const ids = Array.from({length: 50}, (_, n) => JSON.stringify(make({band: 'high', kinds: KINDS, count: 10}, seed(n)).sections));
  assert.equal(new Set(ids).size, 50);
  assert.notDeepEqual(make({band: 'high', kinds: KINDS, count: 10}, seed(1)).sections, make({band: 'high', kinds: KINDS, count: 10}, seed(1), BANK, VERSION + 1).sections);
  assert.match(newIdiomSeed(), /^[0-9a-f]{8}$/);
});

test('bad settings, seeds and paper numbers are refused', () => {
  const good = {band: 'low', kinds: ['fill'], themes: [], count: 5};
  for (const bad of [null, {}, {...good, band: 'x'}, {...good, count: 6}, {...good, count: '5'}, {...good, kinds: 'fill'}, {...good, kinds: ['fill', 'fill']}, {...good, kinds: ['x']}, {...good, themes: ['x']}, {...good, themes: ['生活', '生活']}, {...good, extra: 1}]) assert.throws(() => generateIdiomPaper(BANK, VERSION, bad, seed(1)), code('BAD_CONFIG'), JSON.stringify(bad));
  assert.throws(() => generateIdiomPaper(BANK, VERSION, {...good, kinds: []}, seed(1)), code('NO_KINDS'));
  for (const bad of ['', 'ABCDEF01', '1234567', 'zzzzzzzz', undefined]) assert.throws(() => generateIdiomPaper(BANK, VERSION, good, bad), code('BAD_SEED'));
  const number = encodePaperCode(VERSION, good, '0a1b2c3d');
  assert.equal(number, `C${VERSION}-L105ff-0a1b2c3d`);
  for (const bad of ['', number.slice(1), number.replace('L1', 'L0'), number.replace('105', '106'), number.replace('ff', '00'), `${number}0`, undefined]) assert.throws(() => decodePaperCode(bad, VERSION), code('BAD_CODE'), String(bad));
  assert.throws(() => decodePaperCode(number, VERSION + 1), code('OLD_VERSION'));
});
