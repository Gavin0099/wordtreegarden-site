import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

const loader = `
let mappings;
export function initialize(data) {
  mappings = data;
}
export async function resolve(specifier, context, nextResolve) {
  if (Object.hasOwn(mappings, specifier)) {
    return { url: mappings[specifier], shortCircuit: true };
  }
  return nextResolve(specifier, context);
}
`;
register(`data:text/javascript,${encodeURIComponent(loader)}`, import.meta.url, {
  data: {
    '/zh-worksheet/vocabularyData.mjs': new URL('../edu-hub/chinese-runtime/vocabularyData.mjs', import.meta.url).href,
    '/lesson-transfer.js': new URL('../edu-hub/site/lesson-transfer.js', import.meta.url).href,
  },
});

const {
  PHOTO_BOOK_NAME, LIST_PUBLISHER, deleteSavedList,
  lessonWordsStorage,
  savedBooks,
  previewSave,
  commitSave,
  savedLessons,
  updateSavedWord,
  deleteSavedWord,
} = await import('../edu-hub/site/lesson-words.js');

const guestKey = 'wordtree.teacher.guest.v1:write_practice_vocabulary_v2';
const meta = {
  publisher: '康軒', year: 115, grade: 3, semester: 2, edition: '', lesson: 2,
};
const entries = [
  { word: '山', pronunciation: 'ㄕㄢ', blanks: [1] },
  { word: '水', pronunciation: 'ㄕㄨㄟˇ', blanks: [1] },
  { word: '天空', pronunciation: 'ㄊㄧㄢ ㄎㄨㄥ', blanks: [1, 2] },
  { word: '花朵', pronunciation: 'ㄏㄨㄚ ㄉㄨㄛˇ', blanks: [2] },
];
const storage = () => {
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
    key: index => [...values.keys()][index] ?? null,
    get length() { return values.size; },
  };
};
const locks = () => {
  let chain = Promise.resolve();
  return {
    request(_name, options, callback) {
      const operation = typeof options === 'function' ? options : callback;
      const result = chain.then(operation, operation);
      chain = result.catch(() => {});
      return result;
    },
  };
};
const options = s => ({ storage: s, locks: locks(), stillValid: () => true });
const request = (overrides = {}) => ({ meta, bookId: '', entries, ...overrides });
const raw = s => s.getItem(guestKey);
const data = s => JSON.parse(raw(s));
const counts = result => ({
  ok: result.ok, added: result.added, same: result.same,
  replaced: result.replaced, kept: result.kept,
});

test('空詞庫儲存四個已確認詞語，重複儲存不增加', async () => {
  const s = storage(), o = options(s);
  assert.equal(PHOTO_BOOK_NAME, '我的拍照詞庫');
  assert.deepEqual(previewSave('guest', request(), o).map(row => row.state),
    ['new', 'new', 'new', 'new']);
  const first = await commitSave('guest', request(), o);
  assert.deepEqual(counts(first), { ok: true, added: 4, same: 0, replaced: 0, kept: 0 });
  assert.equal(typeof first.bookId, 'string');
  assert.ok(first.bookId);
  assert.equal(data(s).books.length, 1);
  assert.equal(data(s).books[0].name, '我的拍照詞庫');
  assert.deepEqual(data(s).words.map(w => [w.word, w.pronunciation, w.blanks, w.confirmed]), [
    ['山', ['ㄕㄢ'], [1], true],
    ['水', ['ㄕㄨㄟˇ'], [1], true],
    ['天空', ['ㄊㄧㄢ', 'ㄎㄨㄥ'], [1, 2], true],
    ['花朵', ['ㄏㄨㄚ', 'ㄉㄨㄛˇ'], [2], true],
  ]);
  assert.deepEqual(counts(await commitSave('guest', request(), o)),
    { ok: true, added: 0, same: 4, replaced: 0, kept: 0 });
  assert.equal(data(s).words.length, 4);
  const lessons = savedLessons('guest', { storage: s });
  assert.equal(lessons.length, 1);
  assert.equal(lessons[0].bookId, first.bookId);
  assert.equal(lessons[0].lesson, 2);
  assert.equal(lessons[0].label, '康軒 115 學年度 三年級下學期・第 2 課（我的拍照詞庫，4 個詞）');
  assert.equal(lessons[0].words.length, 4);
});

test('出版社、學年度、年級、版本、學期與課次分開', async () => {
  const s = storage(), o = options(s);
  const variants = [
    meta,
    { ...meta, publisher: '南一' },
    { ...meta, year: 114 },
    { ...meta, grade: 4 },
    { ...meta, edition: '新版' },
    { ...meta, semester: 1 },
    { ...meta, lesson: 3 },
  ];
  for (const variant of variants) {
    const result = await commitSave('guest', request({ meta: variant, entries: [entries[0]] }), o);
    assert.equal(result.ok, true);
    assert.equal(result.added, 1);
  }
  assert.equal(data(s).books.length, 6);
  assert.equal(data(s).words.length, 7);
  assert.equal(savedLessons('guest', { storage: s }).length, 7);
  assert.equal(savedBooks('guest', meta, { storage: s }).length, 1);
  assert.equal(savedBooks('guest', { ...meta, edition: '新版' }, { storage: s }).length, 1);
  assert.ok(savedLessons('guest', { storage: s }).some(lesson => lesson.label.includes('新版')));
});

test('同詞不同音預設保留，明確同意才取代；挖空不同仍是相同', async () => {
  const s = storage(), o = options(s);
  await commitSave('guest', request({ entries: [entries[2]] }), o);
  const same = { word: '天空', pronunciation: 'ㄊㄧㄢ ㄎㄨㄥ', blanks: [2] };
  assert.equal(previewSave('guest', request({ entries: [same] }), o)[0].state, 'same');
  const alternate = { word: '天空', pronunciation: 'ㄊㄧㄢ ㄎㄨㄥˋ', blanks: [2] };
  const row = previewSave('guest', request({ entries: [alternate] }), o)[0];
  assert.equal(row.state, 'conflict');
  assert.deepEqual(row.existing.pronunciation, ['ㄊㄧㄢ', 'ㄎㄨㄥ']);
  assert.deepEqual(counts(await commitSave('guest', request({ entries: [alternate] }), o)),
    { ok: true, added: 0, same: 0, replaced: 0, kept: 1 });
  assert.deepEqual(data(s).words[0].pronunciation, ['ㄊㄧㄢ', 'ㄎㄨㄥ']);
  assert.deepEqual(counts(await commitSave('guest', request({
    entries: [alternate], replace: [{ word: '天空', from: ['ㄊㄧㄢ', 'ㄎㄨㄥ'], to: ['ㄊㄧㄢ', 'ㄎㄨㄥˋ'] }],
  }), o)), { ok: true, added: 0, same: 0, replaced: 1, kept: 0 });
  assert.deepEqual(data(s).words[0].pronunciation, ['ㄊㄧㄢ', 'ㄎㄨㄥˋ']);
  assert.equal(data(s).words.length, 1);
});

test('取代只限家長比對過的兩個注音', async () => {
  const s = storage(), o = options(s);
  await commitSave('guest', request({ entries: [entries[2]] }), o);
  const seen = ['ㄊㄧㄢ', 'ㄎㄨㄥ'], b = ['ㄊㄧㄢ', 'ㄎㄨㄥˋ'], c = ['ㄊㄧㄢ', 'ㄎㄨㄥˇ'];
  const word = reading => ({ word: '天空', pronunciation: reading.join(' '), blanks: [1] });
  // Two readings in one batch: only the ticked one replaces.
  assert.deepEqual(counts(await commitSave('guest', request({
    entries: [word(b), word(c)], replace: [{ word: '天空', from: seen, to: b }],
  }), o)), { ok: true, added: 0, same: 0, replaced: 1, kept: 1 });
  assert.deepEqual(data(s).words[0].pronunciation, b);
  // The saved reading is no longer the one that was compared: nothing is written.
  const before = JSON.stringify(data(s));
  const stale = await commitSave('guest', request({
    entries: [entries[0], word(c)], replace: [{ word: '天空', from: seen, to: c }],
  }), o);
  assert.equal(stale.ok, false);
  assert.equal(stale.reason, 'changed');
  const both = await commitSave('guest', request({
    entries: [word(seen), word(c)], replace: [{ word: '天空', from: b, to: seen }, { word: '天空', from: b, to: c }],
  }), o);
  assert.equal(both.ok, false);
  assert.equal(JSON.stringify(data(s)), before);
  // The same line twice, both ticked, is one decision.
  const twice = { word: '天空', from: b, to: c };
  assert.deepEqual(counts(await commitSave('guest', request({
    entries: [word(c), word(c)], replace: [twice, { ...twice }],
  }), o)), { ok: true, added: 0, same: 1, replaced: 1, kept: 0 });
});

test('同批重複依同音或不同音分類', async () => {
  const s = storage(), o = options(s);
  const batch = [
    entries[0],
    { word: '山', pronunciation: 'ㄕㄢ', blanks: [1] },
    { word: '山', pronunciation: 'ㄙㄢ', blanks: [1] },
  ];
  const rows = previewSave('guest', request({ entries: batch }), o);
  assert.deepEqual(rows.map(row => row.state), ['new', 'same', 'conflict']);
  assert.deepEqual(rows[2].existing.pronunciation, ['ㄕㄢ']);
  assert.deepEqual(counts(await commitSave('guest', request({ entries: batch }), o)),
    { ok: true, added: 1, same: 1, replaced: 0, kept: 1 });
  assert.equal(data(s).words.length, 1);
  assert.deepEqual(data(s).words[0].pronunciation, ['ㄕㄢ']);
});

test('身分隔離及訪客實際儲存鍵', async () => {
  const s = storage(), o = options(s);
  const child = 'child:["u","f","A"]';
  const other = 'signed-in-local:u';
  await commitSave('guest', request({ entries: [entries[0]] }), o);
  assert.notEqual(s.getItem(guestKey), null);
  assert.equal(lessonWordsStorage('guest', s).getItem('write_practice_vocabulary_v2'), raw(s));
  assert.equal(savedLessons(child, { storage: s }).length, 0);
  await commitSave(child, request({ entries: [entries[1]] }), o);
  await commitSave(other, request({ entries: [entries[2]] }), o);
  assert.deepEqual(savedLessons('guest', { storage: s })[0].words.map(w => w.word), ['山']);
  assert.deepEqual(savedLessons(child, { storage: s })[0].words.map(w => w.word), ['水']);
  assert.deepEqual(savedLessons(other, { storage: s })[0].words.map(w => w.word), ['天空']);
  assert.notEqual(s.getItem(`edu-lesson-words-v1:${child}:write_practice_vocabulary_v2`), null);
  assert.throws(() => lessonWordsStorage('', s));
});

test('鎖內身分失效或沒有鎖時不寫入', async () => {
  const s = storage();
  const seed = '{"books":[],"words":[],"exams":[]}';
  s.setItem(guestKey, seed);
  let valid = true;
  const delayedLocks = {
    request(_name, _options, callback) {
      valid = false;
      return callback();
    },
  };
  const stale = await commitSave('guest', request(), {
    storage: s, locks: delayedLocks, stillValid: () => valid,
  });
  assert.equal(stale.ok, false);
  assert.equal(stale.reason, 'identity');
  assert.equal(raw(s), seed);
  const unlocked = await commitSave('guest', request(), {
    storage: s, locks: {}, stillValid: () => true,
  });
  assert.equal(unlocked.ok, false);
  assert.equal(unlocked.reason, 'no-locks');
  assert.equal(raw(s), seed);
});

test('寫入拋錯及讀回不符都回報失敗', async () => {
  const throwing = {
    getItem: () => null,
    setItem: () => { throw new Error('quota'); },
  };
  const failed = await commitSave('guest', request(), options(throwing));
  assert.equal(failed.ok, false);
  assert.equal(failed.reason, 'write');
  const silent = { getItem: () => null, setItem: () => {} };
  const mismatch = await commitSave('guest', request(), options(silent));
  assert.equal(mismatch.ok, false);
  assert.equal(mismatch.reason, 'write');
});

test('損壞的 JSON 讀取失敗，所有寫入都保留原字串', async () => {
  for (const damaged of ['{"books":', '', 'null', '{"books":[],"words":[],"exams":{}}']) {
    const s = storage(), o = options(s);
    s.setItem(guestKey, damaged);
    assert.throws(() => savedBooks('guest', meta, { storage: s }));
    assert.throws(() => savedLessons('guest', { storage: s }));
    assert.throws(() => previewSave('guest', request(), { storage: s }));
    assert.equal((await commitSave('guest', request(), o)).reason, 'read');
    assert.equal((await updateSavedWord('guest', 'missing', entries[0], o)).reason, 'read');
    assert.equal((await deleteSavedWord('guest', 'missing', o)).reason, 'read');
    assert.equal(raw(s), damaged);
  }
});

test('既有考卷與其他班級資料保留', async () => {
  const s = storage(), o = options(s);
  const originalBook = {
    id: 'existing-book', name: '其他班級', publisher: '南一',
    year: 114, grade: 2, semester: 1, edition: '',
  };
  const originalWord = {
    id: 'existing-word', bookId: 'existing-book', lesson: 1, word: '木',
    pronunciation: ['ㄇㄨˋ'], blanks: [1], confirmed: true,
  };
  const originalExam = { id: 'exam-1', bookId: 'existing-book', title: '測驗' };
  s.setItem(guestKey, JSON.stringify({
    books: [originalBook], words: [originalWord], exams: [originalExam],
  }));
  assert.equal((await commitSave('guest', request(), o)).ok, true);
  assert.deepEqual(data(s).books.find(book => book.id === 'existing-book'), originalBook);
  assert.deepEqual(data(s).words.find(word => word.id === 'existing-word'), originalWord);
  assert.deepEqual(data(s).exams, [originalExam]);
});

test('兩個同時的 commit 在共用鎖下都保留', async () => {
  const s = storage(), o = options(s);
  const results = await Promise.all([
    commitSave('guest', request({ entries: [entries[0]] }), o),
    commitSave('guest', request({ entries: [entries[1]] }), o),
  ]);
  assert.deepEqual(results.map(result => result.ok), [true, true]);
  assert.equal(data(s).books.length, 1);
  assert.deepEqual(data(s).words.map(word => word.word).sort(), ['山', '水']);
});

test('課次 60 合法，0 與 61 整批不寫', async () => {
  const s = storage(), o = options(s);
  assert.equal((await commitSave('guest', request({
    meta: { ...meta, lesson: 60 }, entries: [entries[0]],
  }), o)).ok, true);
  assert.equal(savedLessons('guest', { storage: s })[0].lesson, 60);
  for (const lesson of [0, 61]) {
    const before = raw(s);
    const result = await commitSave('guest', request({ meta: { ...meta, lesson } }), o);
    assert.equal(result.ok, false);
    assert.equal(result.reason, 'invalid');
    assert.equal(raw(s), before);
  }
});

test('不合法注音使整批失敗', async () => {
  const s = storage(), o = options(s);
  const batch = [entries[0], { word: '水', pronunciation: 'shui', blanks: [1] }];
  const rows = previewSave('guest', request({ entries: batch }), o);
  assert.deepEqual(rows.map(row => row.state), ['new', 'invalid']);
  assert.ok(rows[1].error);
  const result = await commitSave('guest', request({ entries: batch }), o);
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'invalid');
  assert.equal(raw(s), null);
});

test('修改、重複詞拒絕、刪除與不存在的詞', async () => {
  const s = storage(), o = options(s);
  await commitSave('guest', request({ entries: [entries[0], entries[1]] }), o);
  const mountainId = data(s).words.find(word => word.word === '山').id;
  const waterId = data(s).words.find(word => word.word === '水').id;
  const changed = await updateSavedWord('guest', mountainId,
    { word: '木', pronunciation: 'ㄇㄨˋ', blanks: [1] }, o);
  assert.equal(changed.ok, true);
  assert.deepEqual(data(s).words.find(word => word.id === mountainId).pronunciation, ['ㄇㄨˋ']);
  assert.equal(data(s).words.find(word => word.id === mountainId).word, '木');
  const before = raw(s);
  const duplicate = await updateSavedWord('guest', mountainId,
    { word: '水', pronunciation: 'ㄕㄨㄟˇ', blanks: [1] }, o);
  assert.equal(duplicate.ok, false);
  assert.equal(duplicate.reason, 'duplicate');
  assert.equal(raw(s), before);
  assert.equal((await deleteSavedWord('guest', waterId, o)).ok, true);
  assert.deepEqual(data(s).words.map(word => word.word), ['木']);
  assert.equal((await updateSavedWord('guest', 'missing', entries[0], o)).reason, 'missing');
  assert.equal((await deleteSavedWord('guest', 'missing', o)).reason, 'missing');
});

test('訪客存在舊登入鍵時拒絕寫入', async () => {
  const s = storage(), o = options(s);
  s.setItem('write_practice_key', 'legacy-login');
  const result = await commitSave('guest', request(), o);
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'legacy-login');
  assert.equal(raw(s), null);
  assert.equal(s.getItem('write_practice_key'), 'legacy-login');
});


test('自訂詞單分開儲存、合併、標籤與刪除保護', async () => {
  const s = storage(), o = options(s);
  const list = {publisher: LIST_PUBLISHER, name: '期中', year: 115, grade: 3, semester: 2, edition: '', lesson: 1};
  const save = (m, words = entries) => commitSave('guest', request({meta:m, entries:words}), o);
  const first = await save(list, entries.slice(0, 1));
  assert.equal(first.added, 1);
  assert.equal((await save(list, entries.slice(0, 2))).added, 1);
  const other = await save({...list, name:'其他'}, entries.slice(0, 1));
  const year = await save({...list, year:114}, entries.slice(0, 1));
  const lesson = await commitSave('guest', request({entries:entries.slice(0, 1)}), o);
  assert.equal(data(s).books.length, 4);
  const labels = savedLessons('guest', o);
  assert.equal(labels[0].bookId, other.bookId);
  assert.match(labels.find(x => x.bookId === first.bookId).label, /期中（自訂詞單，2 個詞，115 學年度/);
  assert.equal(labels.find(x => x.bookId === other.bookId).label, '其他（自訂詞單，1 個詞）');
  assert.ok(labels.findIndex(x => x.bookId === lesson.bookId) > 2);
  const before = raw(s);
  for (const name of ['', ' '.repeat(2), '長'.repeat(41)]) {
    assert.throws(() => previewSave('guest', request({meta:{...list, name}}), o), /詞單名稱/);
    assert.equal((await save({...list, name})).ok, false);
    assert.equal(raw(s), before);
  }
  assert.equal((await deleteSavedList('guest', lesson.bookId, o)).ok, false);
  let snapshot = data(s);
  snapshot.exams.push({id:'exam', book:{id:first.bookId}});
  s.setItem(guestKey, JSON.stringify(snapshot));
  const withExam = raw(s);
  assert.equal((await deleteSavedList('guest', first.bookId, o)).reason, 'in-use');
  assert.equal(raw(s), withExam);
  assert.equal((await deleteSavedList('guest', year.bookId, o)).ok, true);
  snapshot = data(s);
  assert.equal(snapshot.exams.length, 1);
  assert.ok(snapshot.books.some(b => b.id === lesson.bookId));
  assert.ok(snapshot.words.some(w => w.bookId === lesson.bookId));
  assert.ok(!snapshot.words.some(w => w.bookId === year.bookId));
  assert.equal((await save({...list, name:PHOTO_BOOK_NAME})).ok, true);
});
