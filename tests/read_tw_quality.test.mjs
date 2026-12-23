import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { runInNewContext } from 'node:vm';

const source = readFileSync('edu-hub/site/reading-lessons.js', 'utf8');
const lessons = JSON.parse(source.split('const readingLessons = ')[1].trim().slice(0, -1));
const originalQuestions = JSON.parse(readFileSync('tests/fixtures/read-q-v1-questions.json', 'utf8'));
const thirdBatch = JSON.parse(readFileSync('docs/reading-quality/read-q-candidates-03.json', 'utf8')).lessons;
const thirdBatchSlugs = new Set(thirdBatch.map(l => l.slug));
const historicalLessons = lessons.map(lesson => {
  if (!Object.hasOwn(originalQuestions, lesson.slug)) return lesson;
  const { questionVersion, ...original } = lesson;
  return { ...original, questions: originalQuestions[lesson.slug] };
});
const digest = value => createHash('sha256').update(JSON.stringify(value), 'utf8').digest('hex');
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
  assert.equal(digest(lessons.slice(0, 11)), 'ab6e54a54d0b55177ec7b1d21bb75670be82c7d5ab42577a470fe15c880b051e');
});

test('existing twenty lessons and reading progress retain their baselines', () => {
  const digest = value => createHash('sha256').update(value, 'utf8').digest('hex');
  assert.equal(digest(JSON.stringify(historicalLessons.slice(0, 20))), 'fea9c0485979ba619650bed045d3eb9b432a690b56620dae339571ba0265e035');
  const progress = readFileSync('edu-hub/site/reading-progress.js', 'utf8').replace(/\r\n/g, '\n');
  assert.equal(digest(progress.split('  const familyStore =')[0]), '77d0863949cfeae1d6ff7fbf33d28395d7d3f9b7f58e937db3c76280f4bf625b');
  assert.equal(digest(progress), '488ec662d6064acfa31428c1369d22dc679f165bfae4ab79e5acdbac440ffd89');
});

test('first thirty-five lessons retain the READ-TW06-B approved baseline', () => {
  assert.ok(lessons.length >= 35);
  assert.equal(digest(historicalLessons.slice(0, 35)), '4ad243c6ad95ca5280c7c34766a0241284707e750f9db5263a61682af22febaa');
});

test('first forty-one lessons retain the READ-TW06-C approved baseline', () => {
  assert.ok(lessons.length >= 41);
  assert.equal(digest(historicalLessons.slice(0, 41)), 'eaa384a778006f71890792fddea0088ead5e80cbc39a326afaef495f3a1ccb02');
});

test('first forty-seven lessons retain the READ-TW06-D approved baseline', () => {
  assert.ok(lessons.length >= 47);
  assert.equal(digest(historicalLessons.slice(0, 47)), 'ab82d69dc5fd32bbe4fb4b2f1e23a3ddc41bc93adba950994689bbe46df08ce1');
});

test('first fifty-three lessons and the standalone bookshelf retain the READ-TW06-E baseline', () => {
  const progressSource = readFileSync('edu-hub/site/reading-progress.js', 'utf8');
  const bookshelf = runInNewContext(progressSource.split('const ReadingProgress =')[0] + '\nbookshelfLesson');
  assert.equal(digest(historicalLessons.slice(0, 53)), 'ccaef7c0663360af7cba4a9646fd443139a2246222146bc5687ef3151252f292');
  assert.equal(digest(bookshelf), 'd66b2f94de330a49a96855fe2931ecf268048a1f16e120d0c30f7147473ef299');
});

const questionsBySlug = items => Object.fromEntries(items.map(l => [l.slug, l.questions]));

test('READ-Q-V03 retains the six previously adopted question versions and its baselines', () => {
  const revised = lessons.filter(l => l.questionVersion === 2 && !thirdBatchSlugs.has(l.slug));
  const unchanged = historicalLessons.filter(l => !revised.some(item => item.slug === l.slug));
  assert.equal(unchanged.length, 53);
  assert.equal(revised.length, 6);
  assert.equal(digest(unchanged), '3db697c12f61e5e1d93bbba21eab969170b7a6091c896b88f4e2824b38ecc172');
  assert.equal(digest(questionsBySlug(revised)), 'b19afc8ca45251c93c31fd620cc57100f08ff05c9ab8067f037f0b6e376a57dd');
  assert.equal(digest(questionsBySlug(revised.map(l => ({ ...l, questions: originalQuestions[l.slug] })))),
    'cbda8b02f1825dbad51527fa94ebffda70e91dbdaabeb19b7ec5b8486c4b3949');
  checkRevisedQuestions(revised, 4);
});

test('READ-Q-03 pins story content, the 54 unaffected articles and both versions of its six question sets', () => {
  const metadata = lessons.map(({ questions, questionVersion, ...article }) => article);
  const revised = lessons.filter(l => thirdBatchSlugs.has(l.slug));
  const unaffected = lessons.filter(l => !thirdBatchSlugs.has(l.slug));
  const versioned = lessons.filter(l => l.questionVersion === 2).map(l => l.slug).sort();
  assert.equal(versioned.length, 12);
  assert.deepEqual(versioned, Object.keys(originalQuestions).sort());
  assert.equal(revised.length, 6);
  assert.equal(unaffected.length, 53); // The standalone bookshelf is pinned above.
  assert.equal(digest(metadata), '13d3b8165880dad2781db548099d247a5184f38bc626b3f5c5e476ed3441bdaf');
  assert.equal(digest(unaffected), '5ea78d38ea27036d333846b55b0c75e709b388ff1afdeb8206f1bc56fd455647');
  assert.equal(digest(questionsBySlug(revised)), '2b9fac9f54492940e647366a8bf613659f690e1b375aade1f48f4fae17501a46');
  assert.equal(digest(questionsBySlug(revised.map(l => ({ ...l, questions: originalQuestions[l.slug] })))),
    '812d62c1d8e3aa0f12351c9383a930bec8f29ce942b10e0dbe6408a160b6baa9');
  for (const lesson of revised) {
    const candidate = thirdBatch.find(l => l.slug === lesson.slug);
    assert.deepEqual(lesson.questions, candidate.questions, lesson.slug);
    assert.deepEqual(originalQuestions[lesson.slug], candidate.originalQuestions, lesson.slug);
  }
  checkRevisedQuestions(revised, 9);
});

function checkRevisedQuestions(revised, maxLengthSpread) {
  const answers = [0, 0, 0];
  for (const lesson of revised) {
    assert.equal(lesson.questions.length, 4, lesson.slug);
    assert.deepEqual(lesson.questions.map(q => q.concept), processes, lesson.slug);
    for (const [index, q] of lesson.questions.entries()) {
      const label = `${lesson.slug} Q${index + 1}`;
      assert.deepEqual(Object.keys(q), ['q', 'options', 'correct', 'passages', 'evidence', 'why', 'concept'], label);
      assert.ok(q.passages.length && q.passages.every(n => Number.isInteger(n) && n > 0 && n <= lesson.passages.length), label);
      assert.ok(q.passages.some(n => lesson.passages[n - 1].includes(q.evidence)), label);
      const lengths = q.options.map(option => [...option].length);
      assert.ok(Math.max(...lengths) - Math.min(...lengths) <= maxLengthSpread, label);
      assert.ok(lengths.some((length, i) => i !== q.correct && length >= lengths[q.correct]), label);
      answers[q.correct]++;
    }
  }
  assert.deepEqual(answers, [8, 8, 8]);
}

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
