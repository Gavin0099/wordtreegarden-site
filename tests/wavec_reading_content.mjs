import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { runInNewContext } from 'node:vm';

const parse = source => JSON.parse(source.split('const readingLessons = ')[1].trim().slice(0, -1));
const lessons = parse(readFileSync('edu-hub/site/reading-lessons.js', 'utf8'));
// SHA-256 of JSON.stringify(parsed lessons) and normalized progress source at
// 660fc167a3833d3a0ffdf7051a8e8e7598792254, immediately before Wave C.
const sha256 = value => createHash('sha256').update(value).digest('hex');
const progressSource = readFileSync('edu-hub/site/reading-progress.js', 'utf8');
const bookshelf = runInNewContext(progressSource.split('const ReadingProgress =')[0] + '\nbookshelfLesson');
const text = x => typeof x === 'string' && x.trim().length > 0;

test('original lessons remain byte-equivalent as parsed data, preserving progress identity', () => {
  assert.equal(lessons.slice(0, 11).length, 11);
  assert.equal(sha256(JSON.stringify(lessons.slice(0, 11))), 'ab6e54a54d0b55177ec7b1d21bb75670be82c7d5ab42577a470fe15c880b051e');
  assert.equal(sha256(progressSource.replace(/\r\n/g, '\n')), '7f06d71982cf65d3cc1dd4d1db0b8549c49aac58e5e3a27cdf142389c3b0d728');
});
test('all lessons satisfy the existing reader contract', () => {
  assert.equal(lessons.length, 20); // The twelfth original is bookshelf in reading-progress.js.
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
  const fresh = lessons.slice(11);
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
