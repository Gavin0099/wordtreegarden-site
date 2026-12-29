import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../edu-hub/site/homophone-phrases.js', import.meta.url), 'utf8');
const {HOMOPHONE_PHRASES, replaceHomophoneSingles: replace} = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
const rawDb = await readFile(new URL('../edu-hub/chinese-runtime/db_core.js', import.meta.url), 'utf8');
const context = {window: {}};
vm.runInNewContext(rawDb, context);
const db = context.window.MOE_DATA;
// Readings absent from the core database require a documented, explicit exception.
const exceptions = new Map([['蘆 ˙ㄌㄨ', '葫蘆 is read with a neutral second syllable']]);
const readingPattern = /^(?:˙[ㄅ-ㆿ]{1,3}|[ㄅ-ㆿ]{1,3}[ˊˇˋ]?)$/u;

test('every table entry has complete verified readings', () => {
  const table = source.match(/const TABLE = `([\s\S]*?)`;/u)[1];
  const keys = new Set();
  for (const line of table.split(/\r?\n/u)) {
    const [key, ...phrases] = line.split('|');
    assert.match(key, /^\p{Script=Han} [ㄅ-ㆿ]+[ˊˇˋ]?$/u);
    assert.ok(!keys.has(key)); keys.add(key);
    assert.ok(phrases.length);
    const [target, reading] = key.split(' '), words = new Set();
    for (const phrase of phrases) {
      const [word, ...sounds] = phrase.split(' '), chars = Array.from(word);
      assert.ok(chars.length >= 2 && chars.length <= 4);
      assert.ok(chars.every(c => /\p{Script=Han}/u.test(c)));
      assert.equal(chars.filter(c => c === target).length, 1);
      assert.equal(sounds.length, chars.length);
      assert.equal(sounds[chars.indexOf(target)], reading);
      assert.ok(!words.has(word)); words.add(word);
      chars.forEach((char, i) => {
        assert.match(sounds[i], readingPattern);
        if (char === target) return;
        const readings = (Array.isArray(db[char]?.zhuyin) ? db[char].zhuyin : [db[char]?.zhuyin])
          .filter(Boolean).flatMap(x => x.split('<br>')).map(x => x.trim().replace(/ˉ$/u, ''));
        assert.ok(readings.includes(sounds[i]) || exceptions.has(char + ' ' + sounds[i]), char + ' ' + sounds[i]);
        if (exceptions.has(char + ' ' + sounds[i])) assert.ok(exceptions.get(char + ' ' + sounds[i]));
      });
    }
  }
  assert.equal(HOMOPHONE_PHRASES.size, keys.size);
  assert.ok(keys.size >= 580);
});

test('selection avoids used words and asked neighbours, then blanks neighbours', () => {
  const e = (word, sound) => ({word, pronunciation:[sound], blanks:[1]});
  const entries = [e('力','ㄌㄧˋ'), e('麗','ㄌㄧˋ'), e('氣','ㄑㄧˋ'), e('天','ㄊㄧㄢ')];
  const phrases = new Map([
    ['力 ㄌㄧˋ', [{word:'力氣', pronunciation:['ㄌㄧˋ','ㄑㄧˋ']}, {word:'力道', pronunciation:['ㄌㄧˋ','ㄉㄠˋ']}]],
    ['麗 ㄌㄧˋ', [{word:'美麗', pronunciation:['ㄇㄟˇ','ㄌㄧˋ']}]],
  ]);
  const result = replace(entries, {words:['美麗'], phrases});
  assert.deepEqual(result.entries.map(x => x.word), ['力道','麗','氣','天']);
  assert.deepEqual(result.replaced, ['力']);
  assert.equal(result.entries[1], entries[1]);
  assert.deepEqual(replace(entries, {words:['美麗'], phrases}), result);
  const fallback = replace(entries, {words:['力道'], phrases});
  assert.deepEqual(fallback.entries[0].blanks, [1,2]);
  assert.equal(replace([e('力','ㄌㄧˋ'), e('力','ㄌㄧˋ')]).replaced.length, 0);
  assert.equal(replace([e('力','ㄌㄧˊ'), e('麗','ㄌㄧˊ')]).replaced.length, 0);
});
