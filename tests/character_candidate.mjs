// The thirty character questions keep their contract, have an independent review of exactly this text, and stay unpublished.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile, readdir} from 'node:fs/promises';
import {registerHooks} from 'node:module';
// The page files import each other from the site root, where the candidate build puts them.
registerHooks({resolve: (name, context, next) => next(/^\.\/(math-draw|idiom-layout)\.js$/.test(name) && context.parentURL?.includes('/candidates/') ? new URL(`../edu-hub/site/${name}`, import.meta.url).href : name, context)});
const {CHARACTER_BANK: BANK, CHARACTER_BANK_VERSION: VERSION} = await import('../edu-hub/candidates/characters/character-bank.js');
const {validateCharacters, characterPaper, characterStudentView} = await import('../edu-hub/candidates/characters/character-paper.js');

const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 16);
const register = JSON.parse(await read('../docs/characters/reviews.json'));
function reviewProblems(bank, {bankHash, questions}) {
  const out = bankHash === digest([VERSION, bank]) ? [] : ['bank changed'], rows = new Map(questions.map(r => [r.id, r]));
  for (const e of bank) {
    const r = rows.get(e.id);
    if (!r) out.push(`${e.id}: no review`);
    else if (r.hash !== digest(e) || r.contentVersion !== e.contentVersion) out.push(`${e.id}: changed after review`);
    else if (![r.author, r.reviewer, r.secondQa].every(v => typeof v === 'string' && v.trim()) || r.author.trim() === r.reviewer.trim()) out.push(`${e.id}: author reviewed own work`);
    else if (r.blindAnswers !== 'match' || r.open.some(x => x.level !== 'P2') || r.secondQa.trim() === r.reviewer.trim() || r.secondQa.trim() === r.author.trim() || r.scores !== '2,2,2,2,2' || !['PENDING', 'APPROVED'].includes(r.humanReview)) out.push(`${e.id}: review not passed`);
  }
  return out;
}

test('thirty questions: each band has four radicals, three components and three word choices', () => {
  for (const band of ['low', 'middle', 'high']) {
    const types = BANK.filter(e => e.gradeBand === band).map(e => e.type);
    assert.deepEqual(['radical', 'component', 'choose'].map(t => types.filter(x => x === t).length), [4, 3, 3], band);
  }
  assert.equal(new Set(BANK.map(e => e.focus)).size, BANK.length);
  assert.deepEqual(validateCharacters(BANK), []);
  assert.deepEqual(reviewProblems(BANK, register), []);
});

test('a paper repeats exactly and the child sees no answer', () => {
  for (const band of ['low', 'middle', 'high']) {
    const paper = characterPaper(BANK, VERSION, band), view = characterStudentView(paper);
    assert.deepEqual(paper, characterPaper(BANK, VERSION, band));
    const places = paper.items.map(i => i.answer).join('');
    assert.ok([0, 1, 2].every(k => places.split(k).length - 1 >= 3), places); assert.ok(!/^(\d{3})\1/.test(places), 'a pattern a child could follow');
    for (const item of paper.items) { const e = BANK.find(x => x.id === item.id); assert.equal(item.options[item.answer], e.options[e.answer]); }
    // The right choice is not always the longest or the shortest one.
    assert.ok(paper.items.every(i => new Set(i.options.map(o => o.length)).size === 1));
    assert.ok(!/answer|explanation|distractor|chr-/.test(JSON.stringify(view)));
  }
  assert.throws(() => characterPaper(BANK, VERSION, 'all'), /BAD_BAND/);
});

test('broken questions and stale reviews are refused', () => {
  const refuses = (change, pattern) => { const bank = structuredClone(['chr-l1', 'chr-l2', 'chr-l3', 'chr-m1', 'chr-m2', 'chr-m3'].map(id => BANK.find(e => e.id === id))); change(bank); assert.ok(validateCharacters(bank).some(p => pattern.test(p)), String(pattern)); };
  refuses(b => { b[0].options = ['口部', '足部', '手部']; }, /radical differs/);
  refuses(b => { b[3].options[0] = '相部'; }, /radical differs/);
  refuses(b => { b[4].options[1] = b[4].options[0]; }, /three different/);
  refuses(b => { b[4].options.pop(); }, /three different/);
  refuses(b => { b[4].answer = 3; }, /bad answer/);
  refuses(b => { b[5].answer = 1; }, /not the word/);
  refuses(b => { b[5].prompt = '沒有空格。'; }, /one gap/);
  refuses(b => { b[5].checks.pop(); }, /not looked up/);
  refuses(b => { delete b[3].checks; }, /check missing/);
  refuses(b => { delete b[3].checks[0].url; }, /check missing/);
  refuses(b => { b[3].distractors.pop(); }, /no reason/);
  refuses(b => { delete b[3].sourceRef; }, /no source/);
  refuses(b => { b[3].explanation = ''; }, /missing text/);
  refuses(b => { b[3].curriculumRefs = []; }, /curriculum/);
  refuses(b => { b[1].id = b[0].id; }, /duplicate id/);
  refuses(b => { b[4].prompt = b[3].prompt; }, /duplicate question/);
  refuses(b => { b[0].readings[b[0].prompt].pop(); }, /zhuyin/);
  refuses(b => { delete b[2].readings; }, /zhuyin/);
  const stale = (change, pattern) => { const bank = structuredClone(BANK), rows = structuredClone(register); change(bank, rows.questions[0], rows); assert.ok(reviewProblems(bank, rows).some(p => pattern.test(p)), String(pattern)); };
  stale(b => { b[0].explanation += '。'; }, /changed after review/);
  stale((b, r, all) => all.questions.shift(), /no review/);
  stale((b, r) => { r.reviewer = r.author; }, /own work/);
  for (const field of ['author', 'reviewer', 'secondQa']) stale((b, r) => { delete r[field]; }, /own work/);
  stale((b, r) => { r.secondQa = r.author; }, /not passed/);
  stale((b, r) => { r.secondQa = r.reviewer; }, /not passed/);
  stale((b, r) => { r.scores = '2,2,2,1,2'; }, /not passed/); stale((b, r) => { delete r.secondQa; r.scores = undefined; }, /own work/);
  stale((b, r) => { r.blindAnswers = 'mismatch'; }, /not passed/);
});

test('the candidate is not part of the published site', async () => {
  for (const path of ['../edu-hub/site/pages.py', '../tools/build_site.py']) assert.ok(!/chinese-characters|character-(bank|paper|exam)|candidates/.test(await read(path)), path);
  assert.deepEqual((await readdir(new URL('../edu-hub/site', import.meta.url))).filter(n => /^character-/.test(n)), []);
});
