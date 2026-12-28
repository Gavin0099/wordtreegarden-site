import {makeBook, makeWord, saveWord, readVocabulary, updateVocabulary} from '/zh-worksheet/vocabularyData.mjs';

export const LIST_PUBLISHER = '自訂詞單';
export const PHOTO_BOOK_NAME = '我的拍照詞庫';

const identityValid = value => typeof value === 'string' && (
  value === 'guest' ||
  (value.startsWith('child:') && value.slice(6).trim()) ||
  (value.startsWith('signed-in-local:') && value.slice(16).trim())
);
const fail = (reason, message) => ({ok:false, reason, message});
const problem = (reason, message) => Object.assign(new Error(message), {reason});
const id = () => globalThis.crypto.randomUUID();
const readingText = value => Array.isArray(value) ? value.join(' ') : value;
const sameReading = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// A class word bank can hold a word nobody confirmed yet. Papers cannot use it, so
// the confirmed photo word completes it unless the two readings disagree.
const unfinished = (existing, value) => existing.confirmed !== true &&
  (!existing.pronunciation?.length || sameReading(existing.pronunciation, value.pronunciation));

export function lessonWordsStorage(identityKey, storage = globalThis.localStorage) {
  if (!identityValid(identityKey)) throw new Error('身分識別無效。');
  const prefix = identityKey === 'guest'
    ? 'wordtree.teacher.guest.v1:'
    : `edu-lesson-words-v1:${identityKey}:`;
  return {
    getItem(key) { return storage.getItem(prefix + key); },
    setItem(key, value) { return storage.setItem(prefix + key, value); }
  };
}

function normalizedMeta(meta) {
  if (!meta || typeof meta !== 'object') throw new Error('請填寫課次資料。');
  const named = Object.hasOwn(meta, 'name');
  if (named && (typeof meta.name !== 'string' || !meta.name.trim() || meta.name.trim().length > 40)) throw new Error('詞單名稱請輸入 1 到 40 個字。');
  if (named && meta.publisher !== LIST_PUBLISHER) throw new Error('詞單資料不正確。');
  if (!named && meta.publisher === LIST_PUBLISHER) throw new Error('「自訂詞單」不能作為其他出版社。');
  const book = makeBook({
    id:'', name:named ? meta.name.trim() : PHOTO_BOOK_NAME, publisher:meta.publisher,
    year:meta.year, grade:meta.grade, semester:meta.semester,
    edition:meta.edition ?? ''
  });
  const lesson = Number(meta.lesson);
  if (!Number.isInteger(lesson) || lesson < 1 || lesson > 60) {
    throw new Error('請輸入 1 至 60 之間的課次。');
  }
  if (named && (lesson !== 1 || book.edition !== '')) throw new Error('詞單資料不正確。');
  return {...book, lesson};
}

function matchingBook(book, meta) {
  return book.publisher === meta.publisher && book.year === meta.year &&
    book.grade === meta.grade && book.semester === meta.semester &&
    book.edition === meta.edition;
}

function resolveBook(data, meta, bookId) {
  if (bookId != null && bookId !== '') {
    const book = data.books.find(item => item.id === bookId);
    if (!book || !matchingBook(book, meta) || (meta.publisher === LIST_PUBLISHER && book.name !== meta.name)) throw new Error('請重新選擇同版本的班級詞庫。');
    return book;
  }
  return data.books.find(book => matchingBook(book, meta) && book.name === meta.name) ?? null;
}

function candidate(entry, bookId, lesson, wordId = '') {
  return makeWord({
    id:wordId, bookId, lesson, word:entry.word,
    pronunciation:readingText(entry.pronunciation),
    blanks:entry.blanks, confirmed:true
  });
}

function classify(entries, words, bookId, lesson) {
  if (!Array.isArray(entries)) throw new Error('請提供要儲存的詞語。');
  const seen = new Map();
  for (const entry of words) {
    if (entry.bookId === bookId && entry.lesson === lesson && !seen.has(entry.word)) {
      seen.set(entry.word, entry);
    }
  }
  return entries.map(entry => {
    try {
      const value = candidate(entry, bookId, lesson);
      const existing = seen.get(value.word);
      if (!existing || unfinished(existing, value)) {
        seen.set(value.word, value);
        return {word:value.word, pronunciation:value.pronunciation, blanks:value.blanks, state:'new'};
      }
      return {
        word:value.word, pronunciation:value.pronunciation, blanks:value.blanks,
        state:sameReading(existing.pronunciation, value.pronunciation) ? 'same' : 'conflict',
        existing
      };
    } catch (error) {
      return {
        word:typeof entry?.word === 'string' ? entry.word : '',
        pronunciation:entry?.pronunciation ?? '',
        blanks:entry?.blanks ?? [],
        state:'invalid', error:error.message || '詞語資料無效。'
      };
    }
  });
}

export function savedBooks(identityKey, meta, {storage} = {}) {
  const normalized = makeBook({
    id:'', name:PHOTO_BOOK_NAME, publisher:meta.publisher,
    year:meta.year, grade:meta.grade, semester:meta.semester,
    edition:meta.edition ?? ''
  });
  return readVocabulary(lessonWordsStorage(identityKey, storage)).books
    .filter(book => matchingBook(book, normalized));
}

export function previewSave(identityKey, {meta, bookId, entries}, {storage} = {}) {
  const normalized = normalizedMeta(meta);
  const data = readVocabulary(lessonWordsStorage(identityKey, storage));
  const book = resolveBook(data, normalized, bookId);
  return classify(entries, data.words, book?.id ?? '', normalized.lesson);
}

function legacyLoginPresent(storage) {
  if (storage.getItem('write_practice_key') !== null) return true;
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (typeof key === 'string' && key.startsWith('write-practice-auth:')) return true;
  }
  return false;
}

async function mutate(identityKey, options, change) {
  const {storage = globalThis.localStorage, locks = globalThis.navigator?.locks, stillValid} = options ?? {};
  if (!identityValid(identityKey)) return fail('identity', '身分識別無效，本次沒有儲存。');
  // The caller owns the identity; without a way to re-check it nothing is written.
  if (typeof stillValid !== 'function') return fail('identity', '身分已失效或變更，本次沒有儲存。');
  if (typeof locks?.request !== 'function') return fail('no-locks', '此瀏覽器不支援安全儲存所需的 Web Locks，本次沒有儲存。');

  let result;
  let phase = 'read';
  try {
    const scoped = lessonWordsStorage(identityKey, storage);
    const guarded = {
      getItem(key) {
        phase = 'read';
        return scoped.getItem(key);
      },
      setItem(key, value) {
        phase = 'write';
        scoped.setItem(key, value);
        // Still inside the lock: only a value that can be read back counts as saved.
        if (scoped.getItem(key) !== value) throw new Error('read-back mismatch');
      }
    };
    await updateVocabulary(data => {
      phase = 'identity';
      if (!stillValid()) {
        throw problem('identity', '身分已失效或變更，本次沒有儲存。');
      }
      phase = 'read';
      if (identityKey === 'guest' && legacyLoginPresent(storage)) {
        throw problem('legacy-login', '偵測到舊版登入資料，無法使用訪客詞庫；本次沒有儲存。');
      }
      phase = 'invalid';
      result = change(data);
      phase = 'identity';
      if (!stillValid()) {
        throw problem('identity', '身分已失效或變更，本次沒有儲存。');
      }
    }, guarded, locks);
    return {ok:true, ...result};
  } catch (error) {
    const reason = error?.reason ?? (phase === 'read' ? 'read' : phase === 'identity' ? 'identity' : phase === 'invalid' ? 'invalid' : 'write');
    const messages = {
      read:'無法讀取詞庫，請保留瀏覽器資料以便復原；本次沒有儲存。',
      write:'無法完成或確認儲存，可能是儲存空間不足；請重新檢查詞庫。',
      identity:'身分已失效或變更，本次沒有儲存。',
      invalid:'資料無效，本次沒有儲存。'
    };
    return fail(reason, error?.reason ? error.message : reason === 'invalid' ? (error?.message || messages.invalid) : messages[reason]);
  }
}

export async function commitSave(identityKey, {meta, bookId, entries, replace = []}, options = {}) {
  return mutate(identityKey, options, data => {
    const normalized = normalizedMeta(meta);
    if (!Array.isArray(entries) || !entries.length || !Array.isArray(replace) ||
        !replace.every(item => typeof item?.word === 'string' && Array.isArray(item.from) && Array.isArray(item.to))) {
      throw new Error('請提供有效的詞語與取代選項。');
    }
    let book = resolveBook(data, normalized, bookId);
    const rows = classify(entries, data.words, book?.id ?? '', normalized.lesson);
    const invalid = rows.find(row => row.state === 'invalid');
    if (invalid) throw new Error(invalid.error);
    if (!book) {
      book = makeBook({...normalized, id:id(), name:normalized.name});
      data.books.push(book);
    }
    // Consent covers exactly the two readings the parent compared, once per word.
    const allowed = new Map(replace.map(item => [item.word, item]));
    if (replace.some(item => !sameReading([item.from, item.to], [allowed.get(item.word).from, allowed.get(item.word).to]))) throw new Error('同一個詞語勾選了兩種注音，請只選一種。');
    let added = 0, same = 0, replaced = 0, kept = 0;
    for (const entry of entries) {
      const value = candidate(entry, book.id, normalized.lesson, id());
      const existing = data.words.find(item =>
        item.bookId === book.id && item.lesson === normalized.lesson && item.word === value.word);
      if (!existing) {
        saveWord(data, value);
        added++;
      } else if (unfinished(existing, value)) {
        saveWord(data, {...value, id:existing.id});
        added++;
      } else if (sameReading(existing.pronunciation, value.pronunciation)) {
        same++;
      } else if (allowed.has(value.word) && sameReading(allowed.get(value.word).to, value.pronunciation)) {
        if (!sameReading(allowed.get(value.word).from, existing.pronunciation)) {
          throw problem('changed', `「${value.word}」的注音剛才在別處改過，請重新核對。`);
        }
        saveWord(data, {...value, id:existing.id});
        replaced++;
      } else {
        kept++;
      }
    }
    return {bookId:book.id, added, same, replaced, kept};
  });
}

export function savedLessons(identityKey, {storage} = {}) {
  const data = readVocabulary(lessonWordsStorage(identityKey, storage));
  const lessons = [];
  const grades = ['一', '二', '三', '四', '五', '六'];
  for (const book of data.books) {
    const groups = new Map();
    for (const word of data.words) {
      if (word.bookId !== book.id || word.confirmed !== true) continue;
      if (!groups.has(word.lesson)) groups.set(word.lesson, []);
      groups.get(word.lesson).push(word);
    }
    for (const [lesson, words] of groups) {
      const edition = book.edition ? `・${book.edition}` : '';
      let label = `${book.publisher} ${book.year} 學年度 ${grades[book.grade - 1]}年級${book.semester === 1 ? '上' : '下'}學期${edition}・第 ${lesson} 課（${book.name}，${words.length} 個詞）`;
      if (book.publisher === LIST_PUBLISHER) {
        const duplicate = data.books.some(other => other.id !== book.id && other.publisher === LIST_PUBLISHER && other.name === book.name && (other.year !== book.year || other.grade !== book.grade || other.semester !== book.semester));
        label = `${book.name}（自訂詞單，${words.length} 個詞${duplicate ? `，${book.year} 學年度 ${grades[book.grade - 1]}年級 ${book.semester === 1 ? '上' : '下'}學期` : ''}）`;
      }
      lessons.push({key:JSON.stringify([book.id, lesson]), bookId:book.id, book, lesson, label, words});
    }
  }
  const compareText = (a, b) => String(a ?? '').localeCompare(String(b ?? ''), 'zh-Hant');
  return lessons.sort((a, b) =>
    Number(b.book.publisher === LIST_PUBLISHER) - Number(a.book.publisher === LIST_PUBLISHER) ||
    (a.book.publisher === LIST_PUBLISHER && b.book.publisher === LIST_PUBLISHER ? compareText(a.book.name, b.book.name) : 0) ||
    compareText(a.book.publisher, b.book.publisher) ||
    a.book.year - b.book.year || a.book.grade - b.book.grade ||
    a.book.semester - b.book.semester ||
    compareText(a.book.edition, b.book.edition) ||
    compareText(a.book.name, b.book.name) || a.lesson - b.lesson ||
    compareText(a.bookId, b.bookId));
}

export async function updateSavedWord(identityKey, wordId, fields, options = {}) {
  return mutate(identityKey, options, data => {
    const existing = data.words.find(item => item.id === wordId && item.confirmed === true);
    if (!existing) throw problem('missing', '找不到這個詞語，本次沒有儲存。');
    const updated = candidate(fields, existing.bookId, existing.lesson, existing.id);
    if (data.words.some(item => item.id !== wordId && item.bookId === existing.bookId &&
        item.lesson === existing.lesson && item.word === updated.word)) {
      throw problem('duplicate', '這課已有相同詞語，本次沒有儲存。');
    }
    saveWord(data, updated);
    return {word:updated};
  });
}

export async function deleteSavedWord(identityKey, wordId, options = {}) {
  return mutate(identityKey, options, data => {
    const index = data.words.findIndex(item => item.id === wordId && item.confirmed === true);
    if (index < 0) throw problem('missing', '找不到這個詞語，本次沒有刪除。');
    data.words.splice(index, 1);
    return {wordId};
  });
}

export async function deleteSavedList(identityKey, bookId, options = {}) {
  return mutate(identityKey, options, data => {
    const book = data.books.find(item => item.id === bookId);
    if (!book || book.publisher !== LIST_PUBLISHER) throw problem('invalid', '只能刪除自訂詞單。');
    if (data.exams.some(exam => exam.bookId === bookId || exam.book?.id === bookId)) throw problem('in-use', '這份詞單已有考卷使用，無法刪除。');
    data.books = data.books.filter(item => item.id !== bookId);
    data.words = data.words.filter(item => item.bookId !== bookId);
    return {bookId};
  });
}
