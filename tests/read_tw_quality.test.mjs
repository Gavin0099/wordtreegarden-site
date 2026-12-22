import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { runInNewContext } from 'node:vm';

const source = readFileSync('edu-hub/site/reading-lessons.js', 'utf8');
const lessons = JSON.parse(source.split('const readingLessons = ')[1].trim().slice(0, -1));
const topics = ['動物與自然', '科學與太空', '校園生活', '品格與人際', '台灣文化', '環境與永續', '恐龍與歷史', '冒險與推理', '生活知識'];
const processes = ['提取訊息', '直接推論', '詮釋整合', '比較評估'];
const ranges = { low: [80, 220], middle: [160, 380], high: [220, 550] };
const nonempty = value => typeof value === 'string' && value.trim().length > 0;

function checkTopic(lesson, { requireTopicGroup = false } = {}) {
  if (requireTopicGroup || Object.hasOwn(lesson, 'topicGroup')) assert.ok(topics.includes(lesson.topicGroup), `${lesson.slug}: invalid topicGroup`);
}

function checkEvidence(lesson, question) {
  assert.ok(nonempty(question.evidence) && lesson.passages.some(p => p.includes(question.evidence)), `${lesson.slug}: evidence is not verbatim`);
}

function checkLesson(lesson, legacy, requireTopicGroup) {
  const id = lesson.slug;
  assert.match(id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  assert.ok(nonempty(lesson.title) && nonempty(lesson.intro), id);
  assert.ok(['故事', '科學', '生活資訊'].includes(lesson.genre), id);
  checkTopic(lesson, { requireTopicGroup });
  const band = legacy && lesson.gradeBand === undefined ? 'low' : lesson.gradeBand;
  assert.ok(Object.hasOwn(ranges, band), `${id}: invalid gradeBand`);
  assert.ok(Array.isArray(lesson.passages) && lesson.passages.length > 0 && lesson.passages.every(nonempty), id);
  const count = (lesson.passages.join('').match(/\p{Script=Han}/gu) || []).length;
  const [min, max] = ranges[band];
  assert.ok(count >= min && count <= max, `${id}: ${count} characters`);
  assert.ok(Array.isArray(lesson.questions) && lesson.questions.length >= 4, id);
  for (const q of lesson.questions) {
    assert.ok(Array.isArray(q.options) && q.options.length === 3 && q.options.every(nonempty), id);
    assert.equal(new Set(q.options.map(x => x.trim())).size, 3, id);
    assert.ok(Number.isInteger(q.correct) && q.correct >= 0 && q.correct < q.options.length, id);
    assert.ok(nonempty(q.evidence), id);
    assert.ok(Array.isArray(q.why) && q.why.length === q.options.length && q.why.every(nonempty), id);
    if (!legacy || lesson.gradeBand !== undefined) checkEvidence(lesson, q);
  }
  if (!legacy || lesson.gradeBand !== undefined) {
    for (const process of processes) assert.ok(lesson.questions.some(q => q.concept === process), `${id}: missing ${process}`);
  }
  return band;
}

test('legacy lessons retain their approved baseline', () => {
  const digest = createHash('sha256').update(JSON.stringify(lessons.slice(0, 11)), 'utf8').digest('hex');
  assert.equal(digest, 'ab6e54a54d0b55177ec7b1d21bb75670be82c7d5ab42577a470fe15c880b051e');
});

test('existing twenty lessons and reading progress retain their baselines', () => {
  const digest = value => createHash('sha256').update(value, 'utf8').digest('hex');
  assert.equal(digest(JSON.stringify(lessons.slice(0, 20))), 'fea9c0485979ba619650bed045d3eb9b432a690b56620dae339571ba0265e035');
  const progress = readFileSync('edu-hub/site/reading-progress.js', 'utf8').replace(/\r\n/g, '\n');
  assert.equal(digest(progress.split('  const familyStore =')[0]), 'b9c3dff2461ffe270169c5f901a6d8f96b31b057498dc9983ea4350a4e702487');
  assert.equal(digest(progress), 'ceaf0cea88e4e045a1cc41fa13cf0579aadb82db315a25678fd9f193d7c2f0f6');
});

test('first thirty-five lessons retain the READ-TW06-B approved baseline', () => {
  assert.ok(lessons.length >= 35);
  const digest = createHash('sha256').update(JSON.stringify(lessons.slice(0, 35)), 'utf8').digest('hex');
  assert.equal(digest, '4ad243c6ad95ca5280c7c34766a0241284707e750f9db5263a61682af22febaa');
});

test('first forty-one lessons retain the READ-TW06-C approved baseline', () => {
  assert.ok(lessons.length >= 41);
  const digest = createHash('sha256').update(JSON.stringify(lessons.slice(0, 41)), 'utf8').digest('hex');
  assert.equal(digest, 'eaa384a778006f71890792fddea0088ead5e80cbc39a326afaef495f3a1ccb02');
});

test('first forty-seven lessons retain the READ-TW06-D approved baseline', () => {
  assert.ok(lessons.length >= 47);
  const digest = createHash('sha256').update(JSON.stringify(lessons.slice(0, 47)), 'utf8').digest('hex');
  assert.equal(digest, 'ab82d69dc5fd32bbe4fb4b2f1e23a3ddc41bc93adba950994689bbe46df08ce1');
});

test('first fifty-three lessons and the standalone bookshelf retain the READ-TW06-E baseline', () => {
  const progressSource = readFileSync('edu-hub/site/reading-progress.js', 'utf8');
  const bookshelf = runInNewContext(progressSource.split('const ReadingProgress =')[0] + '\nbookshelfLesson');
  const digest = value => createHash('sha256').update(JSON.stringify(value), 'utf8').digest('hex');
  assert.equal(digest(lessons.slice(0, 53)), 'ccaef7c0663360af7cba4a9646fd443139a2246222146bc5687ef3151252f292');
  assert.equal(digest(bookshelf), 'd66b2f94de330a49a96855fe2931ecf268048a1f16e120d0c30f7147473ef299');
});

test('reading lessons meet quality requirements and cover all grade bands', () => {
  assert.equal(new Set(lessons.map(l => l.slug)).size, lessons.length, 'duplicate slug');
  const bands = new Set(lessons.map((lesson, index) => checkLesson(lesson, index < 11, index >= 20)));
  for (const band of Object.keys(ranges)) assert.ok(bands.has(band), `missing ${band}`);
});

test('rejects evidence that is not verbatim', () => {
  assert.throws(() => checkEvidence({ slug: 'example', passages: ['原文內容'] }, { evidence: '不在原文的證據' }), /evidence is not verbatim/);
});

test('rejects invalid topicGroup', () => {
  assert.throws(() => checkTopic({ slug: 'example', topicGroup: '不合法主題' }), /invalid topicGroup/);
});

test('rejects a new lesson without topicGroup', () => {
  const { topicGroup, ...lesson } = lessons[0];
  assert.throws(() => checkTopic(lesson, { requireTopicGroup: true }), /invalid topicGroup/);
});
