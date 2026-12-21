import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const require = createRequire(import.meta.url);
const words = require('../edu-hub/site/english-word-packs.js');
const api = require('../edu-hub/site/english-sentence-packs.js');
const {sentencePacks: sentences, topics, filterSentencePacks: filter, toText} = api;
const pool = new Set(words.packs.filter(p => p.stage === 'basic-300').flatMap(p => p.entries.map(e => e.word)));

test('coverage and sentence data', () => {
  assert.equal(sentences.length, 60);
  assert.deepEqual(topics, words.topics);
  assert.equal(new Set(sentences.map(s => s.id)).size, 60);
  assert.equal(new Set(sentences.map(s => s.en.toLowerCase())).size, 60);
  for (const {name} of topics) assert.equal(sentences.filter(s => s.topicGroup === name).length, 5);
  for (const s of sentences) {
    assert.match(s.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.match(s.zh, /[\u4e00-\u9fff]/);
    assert.ok(s.pattern.trim() && s.situation.trim());
    assert.ok(['低年級', '中年級', '高年級'].includes(s.gradeBand));
    assert.equal(s.sourcePolicy, 'moe-108-clean-room');
    assert.ok(s.targetWords.length >= 1 && s.targetWords.length <= 3);
    for (const w of s.targetWords) {
      assert.ok(pool.has(w), w);
      assert.match(s.en.toLowerCase(), new RegExp(`\\b${w}\\b`, 'i'));
    }
  }
});
test('filter and text contract', () => {
  assert.equal(filter().length, 60);
  const selected = filter({topicGroup: topics[0].name, gradeBand: '低年級'});
  assert.equal(selected.length, 2);
  assert.ok(selected.every(s => s.topicGroup === topics[0].name && s.gradeBand === '低年級'));
  assert.deepEqual(filter({topicGroup: '不存在'}), []);
  assert.equal(toText(selected), selected.map(s => `${s.en} | ${s.zh}`).join('\n'));
  assert.equal(toText([]), '');
});
test('reviewed grade bands and sentence patterns', () => {
  for (const {name} of topics) {
    const bands = new Set(sentences.filter(s => s.topicGroup === name).map(s => s.gradeBand));
    assert.deepEqual(bands, new Set(['低年級', '中年級', '高年級']));
  }
  const byId = id => sentences.find(s => s.id === id);
  assert.equal(byId('actions-sports-5').gradeBand, '低年級');
  assert.equal(byId('actions-sports-4').gradeBand, '高年級');
  assert.deepEqual(byId('numbers-time-3').targetWords, ['time']);
  assert.equal(byId('numbers-time-3').pattern.replace('___', 'time'), byId('numbers-time-3').en);
  assert.equal(byId('family-people-4').zh, '你的姊姊／妹妹在學校嗎？');
  assert.equal(byId('clothes-accessories-4').pattern, 'I need a/an ___ today.');
});
test('browser global works without CommonJS', () => {
  const context = {window: {}};
  vm.runInNewContext(readFileSync(new URL('../edu-hub/site/english-sentence-packs.js', import.meta.url), 'utf8'), context);
  assert.equal(context.window.EnglishSentencePacks.sentencePacks.length, 60);
});
