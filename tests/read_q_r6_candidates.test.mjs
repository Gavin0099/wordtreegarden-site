import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const source = read('../edu-hub/site/reading-lessons.js');
const lessons = JSON.parse(source.split('const readingLessons = ')[1].trim().slice(0, -1));
const r6 = JSON.parse(read('../docs/reading-quality/read-q-candidates-03-r6.json'));
const revisedQuestions = {
  'brush-teeth-timer': 4,
  'low-life': 4,
  'paper-cup-sorting': 3,
  'fiddler-crab-wetland': 4,
  'solar-panel-cloudy-day': 3,
  'check-online-news': 4,
};
const questionKeys = ['q', 'options', 'correct', 'passages', 'evidence', 'why', 'concept'];
const processes = ['提取訊息', '直接推論', '詮釋整合', '比較評估'];
const nonempty = value => typeof value === 'string' && value.trim().length > 0;
const length = value => [...value].length;

test('the candidate leaves the 0008df0f live reading catalog intact', () => {
  const digest = createHash('sha256').update(source.replace(/\r\n/g, '\n')).digest('hex');
  assert.equal(digest, '6a34eb3d9d45ac9747e51d5c8c00ba27c72e7c524a58108378611c441ddf4d19');
});

test('round six contains exactly one revision per article and copies the other 18 live questions verbatim', () => {
  assert.equal(r6.schemaVersion, 1);
  assert.equal(r6.status, 'CANDIDATE');
  assert.deepEqual(r6.lessons.map(lesson => lesson.slug).sort(), Object.keys(revisedQuestions).sort());
  for (const { slug, originalQuestions, questions, changes } of r6.lessons) {
    const live = lessons.find(lesson => lesson.slug === slug);
    assert.equal(live.questionVersion, 2, slug);
    assert.deepEqual(originalQuestions, live.questions, slug);
    assert.equal(questions.length, 4, slug);
    assert.deepEqual(changes.map(change => change.question), [1, 2, 3, 4], slug);
    const revised = revisedQuestions[slug] - 1;
    for (const [index, q] of questions.entries()) {
      const label = `${slug} Q${index + 1}`;
      const { action, reason, withoutPassage } = changes[index];
      assert.ok(nonempty(reason) && nonempty(withoutPassage), label);
      if (index === revised) {
        assert.equal(action, 'revise', label);
        assert.equal(q.changedIn, 6, label);
        assert.ok(nonempty(q.leak), label);
        assert.notEqual(q.q, live.questions[index].q, label);
        assert.deepEqual(Object.keys(q).sort(), [...questionKeys, 'changedIn', 'leak'].sort(), label);
      } else {
        assert.equal(action, 'keep', label);
        assert.deepEqual(q, live.questions[index], label);
      }
    }
  }
});

test('all 24 questions retain four reading processes and cite their declared paragraphs verbatim', () => {
  for (const { slug, questions } of r6.lessons) {
    const { passages } = lessons.find(lesson => lesson.slug === slug);
    assert.deepEqual(questions.map(q => q.concept), processes, slug);
    for (const [index, q] of questions.entries()) {
      const label = `${slug} Q${index + 1}`;
      assert.ok(nonempty(q.q), label);
      assert.ok(Array.isArray(q.options) && q.options.length === 3 && q.options.every(nonempty), label);
      assert.equal(new Set(q.options.map(option => option.trim())).size, 3, label);
      assert.ok(Number.isInteger(q.correct) && q.correct >= 0 && q.correct < 3, label);
      assert.ok(Array.isArray(q.why) && q.why.length === 3 && q.why.every(nonempty), label);
      assert.ok(Array.isArray(q.passages) && q.passages.length > 0, label);
      assert.equal(new Set(q.passages).size, q.passages.length, label);
      const cited = q.passages.map(n => {
        assert.ok(Number.isInteger(n) && n >= 1 && n <= passages.length, label);
        return passages[n - 1];
      });
      assert.ok(nonempty(q.evidence) && cited.some(paragraph => paragraph.includes(q.evidence)), label);
    }
  }
});

test('question lengths fit the grade bands and correct positions are balanced', () => {
  const counts = [0, 0, 0];
  let shortestRevisions = 0;
  for (const { slug, questions } of r6.lessons) {
    const { gradeBand } = lessons.find(lesson => lesson.slug === slug);
    for (const [index, q] of questions.entries()) {
      const label = `${slug} Q${index + 1}`;
      const lengths = q.options.map(length);
      if (gradeBand === 'low') {
        assert.ok(length(q.q) <= 22, label);
        assert.ok(lengths.every(n => n <= 14), label);
      }
      if (gradeBand === 'high') assert.ok(length(q.q) <= 36, label);
      assert.ok(Math.max(...lengths) - Math.min(...lengths) <= 9, label);
      assert.ok(lengths.some((n, option) => option !== q.correct && n >= lengths[q.correct]), label);
      if (q.changedIn === 6 && lengths.every((n, option) => option === q.correct || n > lengths[q.correct])) {
        shortestRevisions++;
      }
      counts[q.correct]++;
    }
  }
  assert.deepEqual(counts, [8, 8, 8]);
  assert.ok(shortestRevisions < Object.keys(revisedQuestions).length, 'unique shortest option gives away every revised answer');
});
