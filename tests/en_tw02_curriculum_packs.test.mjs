import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { packs, topics, filterPacks, toText } = require('../edu-hub/site/english-word-packs.js');
const pool = JSON.parse(readFileSync(new URL('../deployment/moe-108-basic-1200-pool.json', import.meta.url), 'utf8'));
const basic = packs.filter(p => p.stage === 'basic-300');
test('syllable divisions preserve spelling and avoid phoneme fragments', () => {
  const entries = basic.flatMap(p => p.entries);
  for (const {word, phonics} of entries) {
    assert.equal(phonics.replaceAll('-', '').toLowerCase(), word.toLowerCase(), word);
    for (const part of phonics.split(' ')) {
      const segments = part.split('-');
      for (const [index, segment] of segments.entries()) {
        assert.ok(segment.length > 1 || (segments.length === 1 && /^[ai]$/i.test(segment)) || (index === 0 && /^[aeiou]$/i.test(segment)) || (index === segments.length - 1 && /^y$/i.test(segment)) || (index === 1 && ['elephant', 'animal', 'family', 'theater'].includes(word) && /^[aei]$/i.test(segment)), `${word}: ${phonics}`);
      }
    }
  }
  for (const word of ['rice', 'fish', 'cake', 'bread', 'shoe', 'book']) {
    assert.equal(entries.find(e => e.word === word).phonics, word);
  }
  assert.equal(basic[0].phonicsNotation, 'syllable-division');
  assert.ok(basic[0].phonicsNote.includes('教學參考 metadata'));
});
test('300 unique official-pool words and spelling coverage', () => {
  const entries = basic.flatMap(p => p.entries);
  const words = entries.map(e => e.word.toLowerCase());
  assert.equal(entries.length, 300);
  assert.equal(new Set(words).size, 300);
  const allowed = new Set(pool.normalizedWords);
  for (const word of words) assert.ok(allowed.has(word), word);
  assert.ok(entries.filter(e => e.coreSpelling === true).length >= 180);
});
test('twelve topics, policy, sizes and grade coverage', () => {
  assert.equal(topics.length, 12);
  assert.equal(new Set(basic.map(p => p.topicGroup)).size, 12);
  assert.deepEqual(new Set(basic.map(p => p.gradeBand)), new Set(['低年級','中年級','高年級']));
  assert.equal(new Set(packs.map(p => p.id)).size, packs.length);
  for (const p of basic) {
    assert.equal(p.sourcePolicy, 'moe-108-clean-room');
    assert.ok(p.entries.length >= 8 && p.entries.length <= 12);
    assert.ok(topics.some(t => t.topicGroup === p.topicGroup || t.name === p.topicGroup));
  }
});
test('filter supports combined criteria and empty matches', () => {
  const p = basic[0];
  assert.ok(filterPacks({topicGroup:p.topicGroup, gradeBand:p.gradeBand, stage:p.stage}).includes(p));
  assert.deepEqual(filterPacks({topicGroup:'不存在'}), []);
  assert.deepEqual(filterPacks({stage:'不存在'}), []);
  assert.deepEqual(filterPacks({gradeBand:'不存在'}), []);
  assert.equal(filterPacks({}).length, packs.length);
});
test('unknown output mode is rejected', () => {
  assert.throws(() => toText(packs[0], 'unknown'));
});

