import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createContext, runInContext } from 'node:vm';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const site = file => read(`../edu-hub/site/${file}.js`);
const family = read('../edu-hub/chinese-account/family-sync.mjs')
  .replace(/^import .+;\r?$/gm, '')
  .replace('export async function initialize', 'async function initialize');
const slug = 'low-story';
const project = 'https://family.test';
const owner = '10000000-0000-4000-8000-000000000001';
const session = '20000000-0000-4000-8000-000000000001';
const familyId = '30000000-0000-4000-8000-000000000001';
const children = ['40000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002'];
const snapshot = reading => ({format:'wordtreegarden-web-family', version:1, subjects:{zh:null, en:null}, reading});

function storage() {
  const values = new Map();
  return {
    get length() { return values.size; }, key: index => [...values.keys()][index] ?? null,
    getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
  };
}

function catalogContext(extra = '', globals = {}) {
  const context = createContext(globals);
  runInContext(site('reading-lessons') + '\n' + extra, context);
  runInContext(site('reading-progress'), context, {filename:'reading-progress.js'});
  return context;
}

async function fixture({child = null, localStorage = storage(), records = new Map(), plain = false} = {}) {
  const sessionStorage = storage(), window = new EventTarget();
  const authKey = `write-practice-auth:${project}`;
  const expires = Math.floor(Date.now() / 1000) + 3600;
  let selection = null;
  const bridge = {
    active: () => selection !== null,
    selection: () => selection,
    select(value) {
      selection = value;
      if (value) sessionStorage.setItem('edu-family-scope-v1', JSON.stringify(value));
      else sessionStorage.removeItem('edu-family-scope-v1');
    },
    readToolScope: () => ({status:'valid'}),
  };
  const recordKey = [project, owner, familyId, child].join('/');
  if (child) {
    bridge.select({owner, session, family:familyId, child, expires, allowed:true});
    const claims = btoa(JSON.stringify({sub:owner, session_id:session, exp:expires}));
    localStorage.setItem(authKey, JSON.stringify({user:{id:owner}, access_token:`fixture.${claims}.local`}));
    if (!records.has(recordKey)) records.set(recordKey, {
      version:1, cloud:{revision:0, snapshot:snapshot({})}, draft:null, conflict:null,
    });
  }
  window.EduFamilyLearning = bridge;
  // Substitute only browser/queue I/O. Offline initialization, all snapshot edits,
  // restore/copy logic, and the reading and week code run from their shipped sources.
  const context = catalogContext('', {
    localStorage, sessionStorage, window, Event, URL, URLSearchParams, Blob, structuredClone, crypto, TextEncoder, atob,
    document:new EventTarget(), location:new URL('https://local.test/account/'),
    navigator:{onLine:false, locks:{request:async (_name, callback) => callback()}}, indexedDB:{open() {}},
    deploymentCloud:{url:project, key:'synthetic'}, googleIdentity:() => false,
    createIndexedDbQueueStorage: () => ({
      getItem: async key => structuredClone(records.get(key) ?? null),
      setItem: async (key, value) => records.set(key, structuredClone(value)),
    }),
  });
  runInContext(site('week') + '\n' + site('reading-local-progress'), context);
  await runInContext(family + '\ninitialize(window.EduFamilyLearning)', context, {filename:'family-sync.mjs'});
  await Promise.resolve();
  const progress = runInContext('ReadingProgress', context), lesson = progress.lessonFor(slug);
  if (plain) delete lesson.contentVersion;
  const original = lesson.questions;
  function revision(version) {
    lesson.questionVersion = version;
    lesson.questions = version === 1 ? original : original.map((question, index) =>
      index === 0 ? {...question, q:`${question.q} (fixture ${version})`} : question);
  }
  const raw = active => JSON.stringify({version:1, contentId:progress.identity(lesson), stage:'questions',
    page:0, active, answers:lesson.questions.map((question, index) => index === 0 ? question.correct : null), completed:[0]});
  const save = value => progress.saveStored(slug, value, progress.entry(slug).prior);
  return {progress, localStorage, window, bridge, revision, raw, save, authKey,
    sync:window.EduFamilySync, readings:() => bridge.store.readings(), record:() => records.get(recordKey)};
}

for (const plain of [false, true]) {
  for (const [index, actor] of ['guest', 'child A', 'child B'].entries()) {
    for (const operation of ['save', 'clear']) {
      test(`${plain ? 'plain' : 'contentVersion'} ${actor}: revised ${operation} preserves original bytes`, async () => {
        const localStorage = storage(), records = new Map();
        const clients = [await fixture({localStorage, plain}), ...await Promise.all(children.map(child =>
          fixture({child, localStorage:storage(), records, plain})))];
        const originals = [];
        for (const [i, client] of clients.entries()) {
          assert.equal(client.progress.readSaved(slug), null);
          await client.save(client.raw(i));
          originals.push(client.progress.readSaved(slug));
          client.revision(2);
          assert.equal(client.progress.readSaved(slug), null);
          assert.equal(client.progress.hasOlderEntry(slug), true);
          assert.deepEqual(Object.keys(client.progress.savedEntries()), []);
        }
        const target = clients[index];
        const revised = target.raw(index);
        if (operation === 'clear') {
          await target.save(null); // The new slot can be empty while old progress exists.
          assert.equal(target.progress.readSaved(slug), null);
        }
        await target.save(revised);
        assert.equal(target.progress.parse(slug, target.progress.readSaved(slug)).value.contentId, JSON.parse(revised).contentId);
        assert.deepEqual(Object.keys(target.progress.savedEntries()), [`${slug}-q2`]);
        for (const [i, client] of clients.entries()) {
          if (i !== index) assert.equal(client.progress.readSaved(slug), null);
        }
        if (operation === 'clear') await target.save(null);
        target.revision(1);
        assert.equal(target.progress.readSaved(slug), originals[index]);
        assert.equal(target.progress.parse(slug, originals[index]).value.active, index);
        target.revision(2);
        assert.equal(target.progress.readSaved(slug) === null, operation === 'clear');
        for (const [i, client] of clients.entries()) {
          client.revision(1);
          assert.equal(client.progress.readSaved(slug), originals[i]);
        }
      });
    }
  }
}

test('Family copy and archive restore keep the guest and both children’s original records', async () => {
  const guest = await fixture();
  const [a, b] = await Promise.all(children.map(child => fixture({child, localStorage:guest.localStorage})));
  // The guest tab saves before login. The shared browser's auth marker is installed below.
  const auth = a.localStorage.getItem(a.authKey);
  a.localStorage.removeItem(a.authKey);
  const guestV1 = guest.raw(0);
  await guest.save(guestV1);
  guest.revision(2);
  const guestV2 = guest.raw(1);
  await guest.save(guestV2);
  a.localStorage.setItem(a.authKey, auth);
  await a.save(a.raw(1));
  await b.save(b.raw(2));
  const aV1 = JSON.stringify(a.readings()[slug]), bV1 = JSON.stringify(b.readings()[slug]);
  const guestKey = `edu-reading-local-v1:guest:${slug}`;
  const localA = a.progress.localKey(slug, encodeURIComponent(JSON.stringify([owner, session, familyId, children[0]])));
  a.localStorage.setItem(localA, a.raw(0));
  const legacyLocalA = a.localStorage.getItem(localA);
  a.revision(2);
  b.revision(2);
  assert.equal(a.sync.previewGuestCopy().reading, 1);
  await a.sync.copyGuest({reading:true});
  assert.equal(a.progress.parse(slug, a.progress.readSaved(slug)).value.active, 1);
  assert.equal(b.progress.readSaved(slug), null);
  const backup = await a.sync.exportChildBackup();
  await a.save(null);
  assert.equal(a.progress.readSaved(slug), null);
  const plan = await a.sync.previewChildRestore(backup, 'pending');
  assert.equal(plan.conflicts.reading, 1);
  assert.equal(plan.counts.reading, 1);
  await a.sync.restoreChildBackup();
  await assert.rejects(b.sync.previewChildRestore(backup, 'pending'), /不屬於目前選定的孩子/);

  // A genuinely missing historical slot can round-trip unchanged from the child’s backup.
  a.revision(3);
  const history = JSON.parse(await backup.text());
  const q2 = `${slug}-q2`;
  const originalHistory = history.pending.snapshot.reading[q2];
  const archiveWith = item => new Blob([JSON.stringify({...history, pending:{...history.pending,
    snapshot:snapshot({[q2]:item})}})]);
  for (const malformed of [{...originalHistory, completed:[99]}, {...originalHistory, extra:true},
    {...originalHistory, answers:[-1]}, {...originalHistory, active:99}, {...originalHistory, contentId:'invalid'}]) {
    await assert.rejects(a.sync.previewChildRestore(archiveWith(malformed), 'pending'));
  }
  a.revision(2);
  await a.save(null);
  a.revision(3);
  assert.equal((await a.sync.previewChildRestore(archiveWith(originalHistory), 'pending')).counts.reading, 1);
  await a.sync.restoreChildBackup();
  assert.equal(JSON.stringify(a.readings()[q2]), JSON.stringify(originalHistory));
  assert.equal(a.progress.readSaved(slug), null);
  assert.equal(a.progress.hasOlderEntry(slug), true);
  assert.equal(JSON.stringify(a.readings()[slug]), aV1);
  assert.equal(JSON.stringify(b.readings()[slug]), bV1);
  assert.equal(a.localStorage.getItem(localA), legacyLocalA);
  assert.equal(guest.localStorage.getItem(guestKey), guestV1);
  assert.equal(guest.localStorage.getItem(`${guestKey}-q2`), guestV2);
  a.revision(2);
  a.localStorage.removeItem(a.authKey);
  assert.equal(a.progress.readSaved(slug), null);
  await assert.rejects(a.save(a.raw(0)), /Reading scope unavailable/);
});

test('catalog rejects collisions and invalid versions or keys', () => {
  for (const version of [1, 2, 3]) {
    assert.throws(() => catalogContext(`readingLessons[0].questionVersion = ${version};
      readingLessons.push({slug: readingLessons[0].slug + '-q2'});`), /storage key collision/);
  }
  assert.throws(() => catalogContext(`readingLessons[0].slug = '${'x'.repeat(78)}';
    readingLessons[0].questionVersion = 2;`), /invalid reading storage key/);
  for (const bad of ['0', '2.5', 'null', '"2"']) {
    assert.throws(() => catalogContext(`readingLessons[0].questionVersion = ${bad};`), /invalid question version/);
  }
  const context = catalogContext(`readingLessons[0].slug = '${'x'.repeat(77)}'; readingLessons[0].questionVersion = 2;`);
  assert.equal(runInContext('ReadingProgress.storageKey(readingLessons[0].slug).length', context), 80);
});

test('a version-1 client preserves an unknown newer key and payload during save and clear', async () => {
  const client = await fixture({child:children[0]});
  const futureKey = `${slug}-q2`;
  const future = {source:'original-reading', completed:[], answers:[null], active:0,
    page:0, stage:'reading', contentId:'f00dcafe', version:1};
  client.record().cloud.snapshot.reading[futureKey] = future;
  await client.save(client.raw(0));
  assert.equal(JSON.stringify(client.readings()[futureKey]), JSON.stringify(future));
  await client.save(null);
  assert.equal(JSON.stringify(client.readings()), JSON.stringify({[futureKey]:future}));
});
