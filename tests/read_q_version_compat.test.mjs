import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const lessons = JSON.parse(read('../edu-hub/site/reading-lessons.js').split('const readingLessons = ')[1].trim().slice(0, -1));
const originalQuestions = JSON.parse(read('./fixtures/read-q-v1-questions.json'));
const thirdBatch = JSON.parse(read('../docs/reading-quality/read-q-candidates-03.json')).lessons.map(l => l.slug);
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

function fixture(slug) {
  const readingLessons = structuredClone(lessons);
  const lesson = readingLessons.find(item => item.slug === slug);
  const { questions: revised, questionVersion } = lesson;
  const original = originalQuestions[slug];
  assert.equal(questionVersion, 2);
  lesson.questions = original;
  delete lesson.questionVersion;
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
    // Keep synthetic snapshots per child, using the same persisted keys and payloads as Family.
    store: {
      curriculumPreference: () => null,
      readings: () => records.get(child),
      saveReading(key, raw, prior) {
        const snapshot = records.get(child);
        const current = snapshot[key] ? JSON.stringify(snapshot[key]) : null;
        assert.equal(prior, current, 'the write must target the selected child\'s prior value');
        if (raw === null) delete snapshot[key];
        else snapshot[key] = { ...progress.exportStoredValue(key, raw), source: 'original-reading' };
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
    if (revisedVersion) lesson.questionVersion = questionVersion;
    else delete lesson.questionVersion;
  }

  function stored(owner, key) {
    if (owner === 'guest') return localStorage.getItem(`edu-reading-local-v1:guest:${key}`);
    const value = records.get(owner)[key];
    return value ? JSON.stringify(value) : null;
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

  return { lesson, progress, select, useRevision, save, stored };
}

async function seedOriginal(slug, harness, fullyAnswered) {
  const { lesson, progress, select, save, stored } = harness;
  const saved = new Map();
  assert.equal(progress.storageKey(slug), slug);
  for (const [index, owner] of owners.entries()) {
    select(owner);
    assert.equal(progress.readSaved(slug), null, `${owner} starts without another owner's record`);
    const count = fullyAnswered ? lesson.questions.length : index + 1;
    const value = await save(count, index);
    const raw = progress.readSaved(slug);
    assert.equal(raw, stored(owner, slug));
    const readback = progress.parse(slug, raw).value;
    assert.deepEqual(structuredClone(readback.answers), value.answers);
    assert.deepEqual(structuredClone(readback.completed), value.completed);
    assert.equal(readback.active, index);
    saved.set(owner, raw);
  }
  assert.equal(new Set(saved.values()).size, owners.length);
  return saved;
}

const adoptedSlugs = Object.keys(originalQuestions);
for (const slug of adoptedSlugs) {
  for (const fullyAnswered of [true, false]) {
    const state = fullyAnswered ? 'completed' : 'in progress';
    test(`${slug}: switching versions preserves ${state} original records without resuming them`, async () => {
      const harness = fixture(slug);
      const { lesson, progress, select, useRevision, stored } = harness;
      const saved = await seedOriginal(slug, harness, fullyAnswered);
      const originalId = progress.identity(lesson);

      useRevision(true);
      assert.equal(progress.storageKey(slug), `${slug}-q2`);
      assert.notEqual(progress.identity(lesson), originalId);
      for (const [owner, raw] of saved) {
        select(owner);
        assert.equal(progress.readSaved(slug), null, `${owner}: no current-version record exists`);
        assert.equal(progress.hasOlderEntry(slug), true);
        assert.throws(() => progress.parse(slug, raw), /^Error: invalid progress$/, `${owner}: cannot resume old answers`);
        assert.equal(stored(owner, slug), raw, `${owner}: rejection leaves original bytes intact`);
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

for (const [batch, slugs] of [
  ['READ-Q-V03', adoptedSlugs.filter(slug => !thirdBatch.includes(slug))],
  ['READ-Q-03', thirdBatch],
]) {
  for (const owner of owners) {
    for (const operation of ['save', 'clear']) {
      test(`${batch}: revised ${operation} preserves the original record for ${owner}`, async () => {
        assert.equal(slugs.length, 6);
        for (const slug of slugs) {
          const harness = fixture(slug);
          const { progress, select, useRevision, save, stored } = harness;
          const saved = await seedOriginal(slug, harness, false);
          const key = `${slug}-q2`;

          useRevision(true);
          select(owner);
          assert.equal(progress.storageKey(slug), key);
          assert.equal(progress.readSaved(slug), null);
          const value = await save(1, 0);
          const revised = progress.readSaved(slug);
          assert.equal(revised, stored(owner, key));
          const expected = owner === 'guest' ? value : { ...value, source: 'original-reading' };
          assert.deepEqual(JSON.parse(revised), expected);
          assert.deepEqual(structuredClone(progress.parse(slug, revised).value), expected);
          for (const [other, raw] of saved) assert.equal(stored(other, slug), raw, `${slug}: save changed ${other}'s old record`);
          if (operation === 'clear') {
            await progress.saveStored(slug, null, progress.entry(slug).prior);
            assert.equal(progress.readSaved(slug), null);
          }
          useRevision(false);
          for (const [other, raw] of saved) {
            select(other);
            assert.equal(progress.readSaved(slug), raw, `${slug}: ${operation} changed ${other}'s old record`);
            assert.deepEqual(structuredClone(progress.parse(slug, raw).value), JSON.parse(raw));
            assert.equal(stored(other, key), other === owner && operation === 'save' ? revised : null);
          }
        }
      });
    }
  }
}
