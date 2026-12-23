import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const lessons = JSON.parse(read('../edu-hub/site/reading-lessons.js').split('const readingLessons = ')[1].trim().slice(0, -1));
const candidate = JSON.parse(read('../docs/reading-quality/read-q-candidates-02.json'));
const progressSource = read('../edu-hub/site/reading-progress.js');
const localSource = read('../edu-hub/site/reading-local-progress.js');
const owners = ['guest', 'child-a', 'child-b'];

function browserStorage() {
  const data = new Map();
  return {
    get length() { return data.size; },
    key: index => [...data.keys()][index] ?? null,
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: key => data.delete(key),
  };
}

function fixture(candidateLesson) {
  const { slug } = candidateLesson;
  const readingLessons = structuredClone(lessons);
  const lesson = readingLessons.find(item => item.slug === slug);
  const original = lesson.questions;
  const { contentVersion } = lesson;
  const revised = candidateLesson.questions;
  const localStorage = browserStorage();
  const sessionStorage = browserStorage();
  const window = new EventTarget();
  const records = new Map(owners.slice(1).map(owner => [owner, {}]));
  let child = null;

  window.EduWeek = {
    readScope: () => ({
      ok: true,
      value: child ? JSON.stringify(['test-owner', 'test-session', 'test-family', child]) : null,
    }),
  };
  window.EduFamilySync = {
    getState: () => ({ authenticated: child !== null, enabled: child !== null, activeChild: child }),
  };
  window.EduFamilyLearning = {
    active: () => child !== null,
    selection: () => ({ owner: 'test-owner', session: 'test-session', family: 'test-family', child }),
    // Emulate the Family store's single reading[slug] slot per child. No sync or network.
    store: {
      curriculumPreference: () => null,
      readings: () => records.get(child),
      saveReading(slug, raw, prior) {
        const snapshot = records.get(child);
        const current = snapshot[slug] ? JSON.stringify(snapshot[slug]) : null;
        assert.equal(prior, current, 'the write must target the selected child\'s prior value');
        if (raw === null) delete snapshot[slug];
        else snapshot[slug] = { ...progress.exportValue(slug, raw), source: 'original-reading' };
        return true;
      },
    },
  };

  const progress = runInNewContext(
    [progressSource, localSource, 'ReadingProgress'].join('\n'),
    { readingLessons, localStorage, sessionStorage, window, Event },
  );

  function select(owner) {
    child = owner === 'guest' ? null : owner;
  }

  function useRevision(revisedVersion) {
    lesson.questions = revisedVersion ? revised : original;
    lesson.contentVersion = revisedVersion ? contentVersion + 1 : contentVersion;
  }

  async function save(numberCorrect, active) {
    const answers = lesson.questions.map((question, index) => index < numberCorrect ? question.correct : null);
    const value = {
      version: 1,
      contentId: progress.identity(lesson),
      stage: 'questions',
      page: 0,
      active,
      answers,
      completed: answers.flatMap((answer, index) => answer === null ? [] : [index]),
    };
    await progress.saveStored(slug, JSON.stringify(value), progress.entry(slug).prior);
    return value;
  }

  return { slug, lesson, progress, select, useRevision, save };
}

async function seedOriginal(harness, fullyAnswered) {
  const { slug, lesson, progress, select, save } = harness;
  const saved = new Map();
  for (const [index, owner] of owners.entries()) {
    select(owner);
    assert.equal(progress.readSaved(slug), null, `${owner} starts without another owner's record`);
    const count = fullyAnswered ? lesson.questions.length : index + 1;
    const value = await save(count, index);
    const raw = progress.readSaved(slug);
    const readback = progress.parse(slug, raw).value;
    assert.deepEqual(structuredClone(readback.answers), value.answers);
    assert.deepEqual(structuredClone(readback.completed), value.completed);
    assert.equal(readback.active, index);
    saved.set(owner, raw);
  }
  assert.equal(new Set(saved.values()).size, owners.length);
  return saved;
}

for (const candidateLesson of candidate.lessons) {
  for (const fullyAnswered of [true, false]) {
    const state = fullyAnswered ? 'completed' : 'in progress';
    test(`${candidateLesson.slug}: switching versions preserves ${state} original records without resuming them`, async () => {
      const harness = fixture(candidateLesson);
      const { slug, lesson, progress, select, useRevision } = harness;
      const saved = await seedOriginal(harness, fullyAnswered);
      const originalId = progress.identity(lesson);

      useRevision(true);
      assert.notEqual(progress.identity(lesson), originalId);
      for (const [owner, raw] of saved) {
        select(owner);
        assert.equal(progress.readSaved(slug), raw, `${owner}: original bytes survive read-only switching`);
        assert.throws(() => progress.parse(slug, raw), /^Error: invalid progress$/, `${owner}: cannot resume old answers`);
        assert.equal(progress.readSaved(slug), raw, `${owner}: rejection leaves original bytes intact`);
      }

      useRevision(false);
      for (const [owner, raw] of saved) {
        select(owner);
        assert.equal(progress.readSaved(slug), raw, `${owner}: exact record survives rollback`);
        assert.deepEqual(structuredClone(progress.parse(slug, raw).value), JSON.parse(raw));
      }
    });
  }
}

// Adoption requirements. These assertions remain strict while the current storage only
// has one slot per slug. Reading the revised questions is safe, but writing or clearing is not.
for (const owner of owners) {
  for (const operation of ['save', 'clear']) {
    test(`adoption: revised ${operation} must preserve the original record for ${owner}`, {todo: 'known gap: one progress slot per slug; fix before adopting revised questions'}, async () => {
      const harness = fixture(candidate.lessons[0]);
      const { slug, progress, select, useRevision, save } = harness;
      const saved = await seedOriginal(harness, false);

      useRevision(true);
      select(owner);
      if (operation === 'save') {
        const value = await save(1, 0);
        assert.equal(progress.parse(slug, progress.readSaved(slug)).value.contentId, value.contentId);
      } else {
        await progress.saveStored(slug, null, progress.entry(slug).prior);
        assert.equal(progress.readSaved(slug), null);
      }

      useRevision(false);
      for (const [other, raw] of saved) {
        if (other === owner) continue;
        select(other);
        assert.equal(progress.readSaved(slug), raw, `${operation} must leave ${other}'s original bytes intact`);
      }
      select(owner);
      const restored = progress.readSaved(slug);
      const observed = restored === null ? 'cleared' : 'replaced by revised progress';
      assert.ok(restored === saved.get(owner), `${owner}: original record was ${observed} after revised ${operation}`);
      assert.deepEqual(structuredClone(progress.parse(slug, restored).value), JSON.parse(saved.get(owner)));
    });
  }
}
