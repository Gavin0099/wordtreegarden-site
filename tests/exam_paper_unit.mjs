import test from 'node:test';
import assert from 'node:assert/strict';
import {drawWords, paperPages, wordKey, PER_PAGE, CHARACTERS_PER_PAGE} from '../edu-hub/site/exam-paper.js';

const words = Array.from({length:106}, (_, i) => ({word:`詞${i}`, pronunciation:[`音${i}`]}));
const keys = list => list.map(wordKey);

test('no limit, or a list that already fits, asks every word in the typed order', () => {
  assert.equal(drawWords(words, 0, 'mixed').words, words);
  assert.equal(drawWords(words.slice(0, 20), 20, 'mixed').words.length, 20);
  assert.deepEqual(drawWords(words.slice(0, 7), 20, 'mixed').words, words.slice(0, 7));
});

test('papers from one list ask every word once before any comes back', () => {
  for (const limit of [10, 20, 30, 40, 50]) {
    let asked = new Set(); const seen = [];
    for (let left = 106; left >= limit; left -= limit) {
      const paper = drawWords(words, limit, 'mixed', asked); asked = paper.asked;
      assert.equal(paper.words.length, limit); seen.push(...keys(paper.words));
    }
    assert.equal(new Set(seen).size, seen.length, `limit ${limit}`);
    const last = drawWords(words, limit, 'mixed', asked), left = keys(words).filter(k => !seen.includes(k));
    assert.equal(new Set(keys(last.words)).size, limit);
    assert.ok(left.every(k => keys(last.words).includes(k)), 'the words not asked yet come first');
  }
});

test('two papers differ', () => assert.notDeepEqual(keys(drawWords(words, 20, 'mixed').words), keys(drawWords(words, 20, 'mixed').words)));

test('words that would look the same are not drawn together', () => {
  const twins = [{word:'公園', pronunciation:['同']}, {word:'公元', pronunciation:['同']}, {word:'長', pronunciation:['一']}, {word:'長', pronunciation:['二']}, {word:'天', pronunciation:['天']}];
  for (let i = 0; i < 200; i++) {
    const a = drawWords(twins, 4, 'character').words, b = drawWords(twins, 4, 'zhuyin').words, c = drawWords(twins, 4, 'mixed').words;
    assert.equal(new Set(a.map(w => w.pronunciation.join())).size, a.length); assert.equal(a.length, 4);
    assert.equal(new Set(b.map(w => w.word)).size, b.length); assert.equal(b.length, 4);
    assert.equal(c.length, 3);
  }
});

test('words that sound the same each get their turn before the round starts again', () => {
  const list = [...Array.from({length:10}, (_, i) => ({word:`同${i}`, pronunciation:['同']})), {word:'天', pronunciation:['天']}];
  let asked = new Set(); const seen = [];
  for (let i = 0; i < 10; i++) {
    const paper = drawWords(list, 10, 'character', asked); asked = paper.asked;
    assert.equal(paper.words.length, 2); seen.push(paper.words.find(w => w.word !== '天').word);
  }
  assert.equal(new Set(seen).size, 10);
});

test('a page holds 20 questions with words of up to four characters, and nothing overflows A4', () => {
  let state = 7; const next = n => (state = state * 48271 % 2147483647) % n;
  for (let round = 0; round < 3000; round++) {
    const max = round % 2 ? 4 : 10, lengths = Array.from({length:1 + next(120)}, () => 1 + next(max));
    const pages = paperPages(lengths);
    assert.equal(pages.reduce((n, p) => { assert.equal(p.start, n); return n + p.count; }, 0), lengths.length);
    if (max === 4) assert.ok(pages.every((p, i) => p.count >= Math.min(PER_PAGE, lengths.length - p.start)));
    for (const p of pages) {
      assert.ok(p.count <= (lengths.slice(p.start, p.start + p.count).every(n => n === 1) ? CHARACTERS_PER_PAGE : PER_PAGE) && p.cell >= 11.5, JSON.stringify(p));
      assert.ok(p.columns * (p.cell * 1.5 + 3) <= 180.01);
      let height = 0;
      for (let i = 0; i < p.count; i += p.columns) height += 17 + p.cell * Math.max(...lengths.slice(p.start + i, p.start + Math.min(i + p.columns, p.count)));
      assert.ok(height <= 190.01, height);
    }
  }
  assert.deepEqual(paperPages(Array(20).fill(2)).map(p => [p.columns, p.tiers.length]), [[5, 4]], "two-character words fill the page without a hole");
  assert.deepEqual(paperPages(Array(130).fill(1)).map(p => p.count), [35, 35, 35, 25]);
  assert.deepEqual(paperPages(Array(106).fill(2)).map(p => p.count), [20, 20, 20, 20, 20, 6]);
});
