import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source = await readFile(new URL('../edu-hub/site/common-words.js', import.meta.url), 'utf8');
const {COMMON_PHRASES, convertSingleCharsToPhrases: convert} = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));

test('詞庫格式與常用字覆蓋', () => {
  assert.ok(Object.keys(COMMON_PHRASES).length >= 500);
  for (const [char, words] of Object.entries(COMMON_PHRASES)) for (const word of words) {
    assert.match(word, /^\p{Script=Han}{2,4}$/u);
    assert.ok(word.includes(char));
  }
});
test('課次優先、既有詞語與未配對字保留，避免重複', () => {
  const result = convert(['山 ㄕㄢ', '山', '晴天 ㄑㄧㄥˊ ㄊㄧㄢ', '龘'], {lessonTerms:['山坡', '山林']});
  assert.deepEqual(result.entries.map(x => x.text), ['山坡', '山林', '晴天 ㄑㄧㄥˊ ㄊㄧㄢ', '龘']);
  assert.equal(result.convertedCount, 2); assert.equal(result.keptCount, 1); assert.equal(result.unmatchedCount, 1);
  assert.equal(convert(['山坡 ㄕㄢ ㄆㄛ', '山'], {lessonTerms:['山坡', '山林']}).entries[1].text, '山林');
  assert.ok(convert(['水']).entries[0].converted);
});

test('既有詞語不重複，長課次詞可使用', () => {
  for (const lines of [['蒸籠', '籠'], ['籠', '蒸籠']]) {
    const result = convert(lines);
    assert.deepEqual(result.entries.map(e => e.text), lines);
    assert.equal(result.unmatchedCount, 1);
  }
  for (const term of ['山上的小花', '山上的小花朵']) {
    assert.equal(convert(['山'], {lessonTerms:[term]}).entries[0].text, term);
  }
  assert.equal(convert(['幾']).entries[0].text, '幾個');
});
