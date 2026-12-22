import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const words = require('../edu-hub/site/english-word-packs.js');
const sentences = require('../edu-hub/site/english-sentence-packs.js');
const { storyPacks, filterStoryPacks, toWorksheetData } = require('../edu-hub/site/english-story-packs.js');

const initialTopicsByBand = {
  低年級: ['食物與水果', '動物'],
  中年級: ['學校與文具', '天氣與季節'],
  高年級: ['家庭與人物', '動作與運動']
};
const basicPacks = words.packs.filter(pack => pack.stage === 'basic-300');
const sourceById = new Map(sentences.sentencePacks.map(sentence => [sentence.id, sentence]));

function assertText(text) {
  assert.equal(typeof text, 'string');
  assert.ok(text.trim());
}

function assertChinese(text) {
  assertText(text);
  assert.match(text, /\p{Script=Han}/u);
}

test('six unique story packs cover the requested topics and grades', () => {
  assert.equal(storyPacks.length, 6);
  assert.equal(new Set(storyPacks.map(pack => pack.id)).size, 6);
  assert.equal(new Set(storyPacks.map(pack => pack.topicGroup)).size, 6);
  assert.equal(words.topics.length, 12);
  assert.deepEqual(sentences.topics, words.topics);
  const legalTopics = new Set(words.topics.map(topic => topic.name));

  for (const pack of storyPacks) {
    assert.match(pack.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assertText(pack.title);
    assertChinese(pack.titleZh);
    assert.ok(legalTopics.has(pack.topicGroup), pack.topicGroup);
    assert.ok(initialTopicsByBand[pack.gradeBand]?.includes(pack.topicGroup), pack.id);
    assert.equal(pack.sourcePolicy, 'moe-108-clean-room');
  }
  for (const [gradeBand, expectedTopics] of Object.entries(initialTopicsByBand)) {
    const actualTopics = storyPacks.filter(pack => pack.gradeBand === gradeBand).map(pack => pack.topicGroup);
    assert.deepEqual(new Set(actualTopics), new Set(expectedTopics));
  }
});

test('story sentences are brief and use the four same-topic basic-300 target words', () => {
  const sourceExamples = new Set(sentences.sentencePacks.map(sentence => sentence.en));
  for (const pack of storyPacks) {
    const topicWords = new Set(basicPacks.filter(wordPack => wordPack.topicGroup === pack.topicGroup)
      .flatMap(wordPack => wordPack.entries.map(entry => entry.word)));
    assert.ok(Array.isArray(pack.storySentences) && pack.storySentences.length > 0, pack.id);
    for (const { en, zh } of pack.storySentences) {
      assertText(en);
      assertChinese(zh);
      assert.ok(!/[\r\n]/.test(en + zh), pack.id);
      assert.ok([...en].length <= 100, en);
      assert.ok([...zh].length <= 100, zh);
      assert.ok(!sourceExamples.has(en), `${pack.id}: ${en}`);
    }
    const passageWords = new Set(pack.storySentences.flatMap(({ en }) => en.toLowerCase().match(/[a-z]+/g)));
    assert.equal(pack.targetWords.length, 4, pack.id);
    assert.equal(new Set(pack.targetWords).size, 4, pack.id);
    for (const word of pack.targetWords) {
      assert.ok(topicWords.has(word), `${pack.id}: ${word}`);
      assert.ok(passageWords.has(word), `${pack.id}: ${word} missing from passage`);
    }
  }
});

test('each pack has four vocabulary, three sourced fill-in and three reading questions', () => {
  for (const { id, topicGroup, targetWords, partA, partB, partC } of storyPacks) {
    assert.equal(partA.length, 4, id);
    assert.deepEqual(new Set(partA.map(item => item.answer)), new Set(targetWords), id);
    for (const { zh } of partA) assertChinese(zh);

    assert.equal(partB.length, 3, id);
    assert.equal(new Set(partB.map(item => item.sentencePackId)).size, 3, id);
    for (const { sentencePackId, pattern, zh, answer } of partB) {
      const source = sourceById.get(sentencePackId);
      assert.equal(source?.topicGroup, topicGroup, sentencePackId);
      assert.equal(pattern, source.pattern, sentencePackId);
      assert.equal(pattern.split('___').length, 2, pattern);
      assertChinese(zh);
      assert.ok(targetWords.includes(answer), answer);
    }

    assert.equal(partC.length, 3, id);
    for (const { question, options, correctIndex, answerZh, explanationZh } of partC) {
      assertText(question);
      assert.equal(options.length, 3, question);
      assert.equal(new Set(options).size, 3, question);
      for (const option of options) assertText(option);
      assert.ok(Number.isInteger(correctIndex) && correctIndex >= 0 && correctIndex < 3, question);
      assertChinese(answerZh);
      assertChinese(explanationZh);
    }
  }
});

test('filterStoryPacks matches exact, combined filters and returns no matches for unknown values', () => {
  assert.deepEqual(filterStoryPacks(), storyPacks);
  assert.deepEqual(filterStoryPacks({ gradeBand: '低年級' }).map(pack => pack.id), ['my-breakfast', 'my-pet-cat']);
  assert.deepEqual(filterStoryPacks({ topicGroup: '天氣與季節' }).map(pack => pack.id), ['a-rainy-day']);
  assert.deepEqual(filterStoryPacks({ topicGroup: '天氣與季節', gradeBand: '中年級' }).map(pack => pack.id), ['a-rainy-day']);
  assert.deepEqual(filterStoryPacks({ topicGroup: '天氣與季節', gradeBand: '高年級' }), []);
  assert.deepEqual(filterStoryPacks({ topicGroup: '不存在' }), []);
  assert.deepEqual(filterStoryPacks({ gradeBand: '不存在' }), []);
});

test('toWorksheetData provides independent student questions and aligned parent answers', () => {
  const { id, title, titleZh, topicGroup, gradeBand, student, parent } = toWorksheetData('my-breakfast');
  assert.deepEqual({ id, title, titleZh, topicGroup, gradeBand }, {
    id: 'my-breakfast', title: 'My Breakfast', titleZh: '我的早餐', topicGroup: '食物與水果', gradeBand: '低年級'
  });
  assert.deepEqual(Object.keys(student).sort(), ['partA', 'partB', 'partC', 'storySentences']);
  assert.equal(student.storySentences[0], 'I have bread and an egg for breakfast.');
  assert.ok(student.storySentences.every(sentence => typeof sentence === 'string'));
  assert.deepEqual(student.partA[0], { zh: '麵包' });
  assert.deepEqual(student.partB[0], { pattern: 'I like ___.', zh: '我喜歡麵包。' });
  assert.deepEqual(student.partC[0], {
    question: 'What does the child eat with the bread?', options: ['An apple.', 'An egg.', 'A banana.']
  });
  assert.deepEqual(parent.storySentences[0], { en: 'I have bread and an egg for breakfast.', zh: '我早餐吃麵包和一顆蛋。' });
  assert.deepEqual(parent.partA.map(item => item.answer), ['bread', 'milk', 'egg', 'apple']);
  assert.deepEqual(parent.partB.map(item => item.answer), ['bread', 'milk', 'apple']);
  assert.deepEqual(parent.partC.map(item => item.answer), ['An egg.', 'Milk.', 'After class.']);
  assert.deepEqual(parent.partC[0], {
    correctIndex: 1, answer: 'An egg.', answerZh: '一顆蛋。', explanationZh: '第一句說早餐吃麵包和一顆蛋。'
  });

  student.partC[0].options[0] = 'Changed';
  parent.storySentences[0].zh = '已更改';
  const freshCopy = toWorksheetData('my-breakfast');
  assert.equal(freshCopy.student.partC[0].options[0], 'An apple.');
  assert.equal(freshCopy.parent.storySentences[0].zh, '我早餐吃麵包和一顆蛋。');
  assert.throws(() => toWorksheetData('missing-id'), RangeError);
});

test('browser global loads on its own without CommonJS', () => {
  const context = { window: {} };
  const source = readFileSync(new URL('../edu-hub/site/english-story-packs.js', import.meta.url), 'utf8');
  vm.runInNewContext(source, context);

  const browser = context.window.EnglishStoryPacks;
  assert.equal(browser.storyPacks.length, 6);
  assert.equal(browser.filterStoryPacks({ gradeBand: '高年級' }).length, 2);
  assert.equal(browser.toWorksheetData('a-rainy-day').parent.partC[2].answer, 'Li.');
});
