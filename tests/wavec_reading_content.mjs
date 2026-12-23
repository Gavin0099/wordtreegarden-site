import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { runInNewContext } from 'node:vm';

const parse = source => JSON.parse(source.split('const readingLessons = ')[1].trim().slice(0, -1));
const lessons = parse(readFileSync('edu-hub/site/reading-lessons.js', 'utf8'));
const originalQuestions = JSON.parse(readFileSync('tests/fixtures/read-q-v1-questions.json', 'utf8'));
const progressSource = readFileSync('edu-hub/site/reading-progress.js', 'utf8');
const bookshelf = runInNewContext(progressSource.split('const ReadingProgress =')[0] + '\nbookshelfLesson');
const text = x => typeof x === 'string' && x.trim().length > 0;

// Pin the original lesson content and the version-aware progress module.
const sha256 = value => createHash('sha256').update(value, 'utf8').digest('hex');
test('original lessons and progress retain their historical identity', () => {
  assert.equal(sha256(JSON.stringify(lessons.slice(0, 11))), 'ab6e54a54d0b55177ec7b1d21bb75670be82c7d5ab42577a470fe15c880b051e');
  const progress = progressSource.replace(/\r\n/g, '\n');
  assert.equal(sha256(progress.split('  const familyStore =')[0]), '77d0863949cfeae1d6ff7fbf33d28395d7d3f9b7f58e937db3c76280f4bf625b');
  assert.equal(sha256(progress), '488ec662d6064acfa31428c1369d22dc679f165bfae4ab79e5acdbac440ffd89');
});
test('all lessons satisfy the existing reader contract', () => {
  assert.ok(lessons.length >= 20); // The twelfth original is bookshelf in reading-progress.js.
  const all = [bookshelf, ...lessons];
  assert.equal(new Set(all.map(x => x.slug)).size, all.length);
  for (const l of all) {
    assert.match(l.slug, /^[a-z0-9-]+$/);
    assert.ok(text(l.title), l.slug);
    if (l.slug !== 'bookshelf') {
      assert.ok([l.intro, l.genre].every(text), l.slug);
      assert.ok(['故事','科學','生活資訊'].includes(l.genre));
    }
    assert.ok(l.passages.length && l.passages.every(text));
    assert.ok(l.questions.length >= 4);
    for (const q of l.questions) {
      assert.ok(text(q.q) && text(q.evidence) && text(q.concept), l.slug);
      assert.equal(q.options.length, 3);
      assert.ok(q.options.every(text));
      assert.equal(new Set(q.options).size, q.options.length);
      assert.ok(Number.isInteger(q.correct) && q.correct >= 0 && q.correct < q.options.length);
      assert.equal(q.why.length, q.options.length);
      assert.ok(q.why.every(text));
      assert.ok(q.passages.length && q.passages.every(n => Number.isInteger(n) && n >= 1 && n <= l.passages.length));
      if (l.gradeBand) assert.ok(q.passages.some(n => l.passages[n - 1].includes(q.evidence)), l.slug + ': ' + q.evidence);
    }
  }
});
test('new articles cover bands, genres, PIRLS and length targets', () => {
  const fresh = lessons.slice(11, 20);
  assert.equal(fresh.length, 9);
  const answers = fresh.flatMap(l => (originalQuestions[l.slug] ?? l.questions).map(q => q.correct));
  assert.equal(answers.length, 36);
  assert.deepEqual([0, 1, 2].map(n => answers.filter(a => a === n).length), [12, 12, 12]);
  assert.ok(answers.some((a, i) => i > 0 && a === answers[i - 1]), 'answers must not follow a simple cycle');
  assert.equal(new Set(fresh.map(l => `${l.gradeBand}/${l.genre}`)).size, 9);
  for (const l of fresh) {
    assert.ok(['low','middle','high'].includes(l.gradeBand));
    assert.equal(l.contentVersion, 1);
    assert.deepEqual(l.questions.map(q => q.concept), ['提取訊息','直接推論','詮釋整合','比較評估']);
    const count = (l.passages.join('').match(/[\u4e00-\u9fff]/g) || []).length;
    const [min,max] = {low:[100,200],middle:[180,350],high:[250,500]}[l.gradeBand];
    assert.ok(count >= min && count <= max, `${l.slug}: ${count}`);
  }
});

test('all 60 lessons have unique dedicated available art and alt text', () => {
  const art = runInNewContext(readFileSync('edu-hub/site/reading-art.js', 'utf8') + '\nReadingArt');
  const all = [bookshelf, ...lessons];
  assert.equal(all.length, 60);
  const hashes = new Set();
  for (const lesson of all) {
    const entry = art.assets[lesson.slug];
    assert.ok(entry && text(entry.alt), lesson.slug);
    assert.ok(entry.src.endsWith('/' + (lesson.slug === 'bookshelf' ? 'story-bookshelf' : 'reading-' + lesson.slug) + '.webp'), lesson.slug);
    const bytes = readFileSync('edu-hub/site' + entry.src);
    const hash = createHash('sha256').update(bytes).digest('hex');
    assert.ok(!hashes.has(hash), lesson.slug);
    hashes.add(hash);
  }
});
