// The idiom bank keeps its contract, and every idiom has a review of exactly this text by someone who did not write it.
// It proves that a review happened and is still valid; it does not replace a teacher.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {IDIOM_BANK as BANK, IDIOM_BANK_VERSION as VERSION} from '../edu-hub/site/idiom-bank.js';
import {validateBank} from '../edu-hub/site/idiom-engine.js';
import {ACCEPTED} from './fixtures/idiom-bank-fixture.js';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const register = JSON.parse(await read('../docs/idioms/reviews.json'));
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 16);

function reviewProblems(bank, {bankHash, idioms}) {
  const out = [], rows = new Map(idioms.map(r => [r.idiomId, r]));
  if (rows.size !== idioms.length) out.push('duplicate review');
  if (bankHash !== digest([VERSION, bank])) out.push('bank changed: raise IDIOM_BANK_VERSION and record the new hash');
  for (const entry of bank) {
    const row = rows.get(entry.idiomId), add = why => out.push(`${entry.idiomId}: ${why}`);
    if (!row) { add('no review'); continue; }
    if (row.hash !== digest(entry) || row.contentVersion !== entry.contentVersion) add('changed after review');
    if (![row.author, row.reviewer].every(v => typeof v === 'string' && v.trim()) || row.author.trim() === row.reviewer.trim()) add('author reviewed own work');
    if (row.blindAnswers !== 'match') add('blind answers do not match');
    if (row.open?.some(x => x.level !== 'P2')) add('open P0 or P1');
    if (row.open?.some(x => !x.reason)) add('open point without a reason');
    if (!['PENDING', 'APPROVED'].includes(row.humanReview)) add('no human review state');
    if (row.secondQa?.scores !== '2,2,2,2,2' || typeof row.secondQa.reviewer !== 'string' || !row.secondQa.reviewer.trim() || [row.author, row.reviewer].some(v => v?.trim() === row.secondQa.reviewer.trim())) add('no full second review');
  }
  for (const id of rows.keys()) if (!bank.some(e => e.idiomId === id)) out.push(`${id}: review without an idiom`);
  return out;
}

test('120 idioms, 40 for each band, keep the contract and have a valid review', () => {
  assert.deepEqual(['low', 'middle', 'high'].map(b => BANK.filter(e => e.gradeBand === b).length), [40, 40, 40]);
  assert.deepEqual(validateBank(BANK), []);
  assert.deepEqual(reviewProblems(BANK, register), []);
  assert.ok(Object.isFrozen(BANK) && Object.isFrozen(BANK[0].questionTemplates[0]));
});

test('two accepted samples for each band pass on their own', () => {
  assert.deepEqual(ACCEPTED.map(e => e.gradeBand), ['low', 'low', 'middle', 'middle', 'high', 'high']);
  assert.deepEqual(validateBank(ACCEPTED, BANK), []);
});

test('every kind of broken entry is refused', () => {
  const refuses = (change, pattern) => {
    const bank = structuredClone(BANK); change(bank[0], bank);
    assert.ok(validateBank(bank).some(p => pattern.test(p)), String(pattern));
  };
  const q = (entry, type) => entry.questionTemplates.find(t => t.type === type);
  refuses(e => { delete e.sourceRef; }, /no source/);
  refuses(e => { e.sourceRef.checkedAt = ''; }, /no source/);
  refuses(e => { e.gradeBand = 'high'; }, /another band/);
  refuses(e => { e.gradeBand = 'grade1'; }, /bad band/);
  refuses((e, bank) => { bank[1].idiomId = e.idiomId; }, /duplicate id/);
  refuses((e, bank) => { bank[1].term = e.term; }, /duplicate term/);
  refuses((e, bank) => { q(bank[1], 'fill').id = q(e, 'fill').id; }, /duplicate question id/);
  refuses(e => { e.idiomId = '1'; }, /bad id/);
  refuses((e, bank) => { const t = q(bank.at(-1), 'fill'), {term} = bank.at(-1); t.sentence += `「${term[t.blanks[0]]}」字要寫好。`; }, /printed in its own sentence/);
  refuses(e => { const t = q(e, 'fill'), i = t.sentence.indexOf('哥哥'); t.zhuyin[i + 1] = 'ㄍㄜ'; }, /neutral tone/);
  refuses(e => { e.term = '一心'; }, /four characters/);
  refuses(e => { e.zhuyin[0] = 'yi'; }, /bad zhuyin/);
  refuses(e => { e.contentVersion = 0; }, /bad version/);
  refuses(e => { e.themeTags = ['其他']; }, /bad theme/);
  refuses(e => { e.difficulty = 4; }, /bad difficulty/);
  refuses(e => { e.curriculumRefs = ['Ab-Ⅳ-1']; }, /curriculum/);
  refuses(e => { e.originalMeaning = '一心做事'; }, /repeats the idiom/);
  refuses(e => { e.originalExamples = ['沒有成語的句子。']; }, /bad example/);
  refuses(e => { e.questionTemplates.pop(); }, /each kind/);
  refuses(e => { q(e, 'fill').sentence = '沒有成語的句子。'; }, /idiom once/);
  refuses(e => { q(e, 'fill').blanks = [0, 2]; }, /bad blanks/);
  refuses(e => { q(e, 'fill').explanation = ''; }, /bad explanation/);
  refuses(e => { q(e, 'meaning').options[1] = q(e, 'meaning').options[0]; }, /three different/);
  refuses(e => { q(e, 'meaning').answer = 3; }, /bad answer/);
  refuses(e => { q(e, 'meaning').options[0] = '一心做好事情'; }, /choice repeats/);
  refuses(e => { q(e, 'context').prompt = '沒有空格的句子。'; }, /one gap/);
  refuses(e => { q(e, 'context').prompt = '他一心想贏，（　　）地練習。'; }, /gives the answer away/);
  refuses(e => { q(e, 'context').answer = 1; }, /not the idiom/);
  refuses((e, bank) => { q(e, 'context').options[1] = bank.at(-1).term; }, /another band/);
});

test('missing, stale and self-approved reviews are refused', () => {
  const refuses = (change, pattern) => {
    const bank = structuredClone(BANK), rows = structuredClone(register); change(rows.idioms[0], bank, rows);
    assert.ok(reviewProblems(bank, rows).some(p => pattern.test(p)), String(pattern));
  };
  refuses((r, b, all) => all.idioms.shift(), /no review/);
  refuses((r, b, all) => all.idioms.push(r), /duplicate review/);
  refuses((r, bank) => { bank[0].originalMeaning += '啊'; }, /changed after review/);
  refuses((r, bank) => { bank[0].originalMeaning += '啊'; }, /bank changed/);
  refuses((r, bank) => bank.shift(), /without an idiom/);
  refuses(r => { r.reviewer = r.author; }, /own work/);
  for (const field of ['author', 'reviewer']) refuses(r => { delete r[field]; }, /own work/);
  refuses(r => { delete r.secondQa.reviewer; }, /second review/);
  refuses(r => { r.secondQa.reviewer = r.author; }, /second review/);
  refuses(r => { r.secondQa.reviewer = r.reviewer; }, /second review/);
  refuses(r => { r.blindAnswers = 'mismatch'; }, /blind answers/);
  refuses(r => { r.open = [{level: 'P1', reason: 'x'}]; }, /open P0 or P1/);
  refuses(r => { r.open = [{level: 'P2'}]; }, /without a reason/);
  refuses(r => { delete r.humanReview; }, /human review/);
  refuses(r => { r.secondQa.scores = '2,2,2,1,2'; }, /second review/);
});

test('the idiom page does not claim a teacher review, and it stores, sends and measures nothing', async () => {
  const [html, pages, resources, measure, home, layout] = await Promise.all(['idiom-exam.html', 'pages.py', 'resources.html', 'measure.js', 'site.js', 'idiom-layout.js'].map(f => read(`../edu-hub/site/${f}`)));
  // The label may go only while the owner's check covers exactly this bank. A changed bank needs a new check or the label back.
  const teacher = register.idioms.every(r => r.humanReview === 'APPROVED'), owner = register.ownerReview?.result === 'accepted' && register.ownerReview.bankHash === register.bankHash;
  if (!teacher && !owner) for (const source of [html, layout]) assert.match(source, /待教師審閱/);
  assert.match(pages, /沒有請學校老師正式審查/);
  for (const source of [html, layout, resources]) assert.ok(!/(教師|老師)已?(審閱|審查|審過|核准)過?/.test(source.replaceAll('待教師審閱', '')));
  // Measuring this page needs the owner's approval.
  assert.ok(!/idiom/.test(measure)); assert.equal(home.split('/tools/chinese-idioms/').length, 3);
  const page = await read('../edu-hub/site/idiom-exam.js') + await read('../edu-hub/site/idiom-layout.js') + await read('../edu-hub/site/idiom-engine.js');
  assert.ok(!/wtgTrack|wtgToolStep|localStorage|sessionStorage|fetch\(|XMLHttpRequest|sendBeacon/.test(page));
});
