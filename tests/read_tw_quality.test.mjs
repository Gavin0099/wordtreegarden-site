import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const source = readFileSync('edu-hub/site/reading-lessons.js', 'utf8');
const lessons = JSON.parse(source.split('const readingLessons = ')[1].trim().slice(0, -1));
const topics = ['動物與自然', '科學與太空', '校園生活', '品格與人際', '台灣文化', '環境與永續', '恐龍與歷史', '冒險與推理', '生活知識'];
const processes = ['提取訊息', '直接推論', '詮釋整合', '比較評估'];
const ranges = { low: [80, 220], middle: [160, 380], high: [220, 550] };
const nonempty = value => typeof value === 'string' && value.trim().length > 0;

function checkTopic(lesson) {
  if (Object.hasOwn(lesson, 'topicGroup')) assert.ok(topics.includes(lesson.topicGroup), `${lesson.slug}: invalid topicGroup`);
}

function checkEvidence(lesson, question) {
  assert.ok(nonempty(question.evidence) && lesson.passages.some(p => p.includes(question.evidence)), `${lesson.slug}: evidence is not verbatim`);
}

function checkLesson(lesson, legacy) {
  const id = lesson.slug;
  assert.match(id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  assert.ok(nonempty(lesson.title) && nonempty(lesson.intro), id);
  assert.ok(['故事', '科學', '生活資訊'].includes(lesson.genre), id);
  checkTopic(lesson);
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

test('reading lessons meet quality requirements and cover all grade bands', () => {
  assert.equal(new Set(lessons.map(l => l.slug)).size, lessons.length, 'duplicate slug');
  const bands = new Set(lessons.map((lesson, index) => checkLesson(lesson, index < 11)));
  for (const band of Object.keys(ranges)) assert.ok(bands.has(band), `missing ${band}`);
});

test('rejects evidence that is not verbatim', () => {
  assert.throws(() => checkEvidence({ slug: 'example', passages: ['原文內容'] }, { evidence: '不在原文的證據' }), /evidence is not verbatim/);
});

test('rejects invalid topicGroup', () => {
  assert.throws(() => checkTopic({ slug: 'example', topicGroup: '不合法主題' }), /invalid topicGroup/);
});
