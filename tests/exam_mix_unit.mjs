import test from 'node:test';
import assert from 'node:assert/strict';
import {mixedTargets, mixedCells, mixedCharacters, maxDraw, newDraw} from '../edu-hub/site/exam-mix.js';

const COUNTS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 16, 17, 40, 300];
const longest = list => list.reduce(([best, now], v, i) => { const n = i && v === list[i - 1] ? now + 1 : 1; return [Math.max(best, n), n]; }, [0, 0])[0];

test('a draw always gives the same paper, balanced and without long runs or a plain pattern', () => {
  for (const count of COUNTS) for (let draw = 1; draw <= maxDraw; draw += count > 40 ? 97 : 7) {
    const list = mixedTargets(count, draw);
    assert.equal(list.length, count);
    assert.deepEqual(mixedTargets(count, draw), list);
    const ones = list.filter(v => v === 1).length;
    assert.ok(list.every(v => v === 0 || v === 1) && Math.abs(count - 2 * ones) <= 1, `${count}/${draw}`);
    assert.ok(longest(list) <= 3, `${count}/${draw}: ${list}`);
    if (count > 3) assert.ok(longest(list) > 1, `${count}/${draw} only alternates`);
  }
});

test('papers differ, and every question gets both kinds about equally often', () => {
  const papers = Array.from({length: 2000}, (_, i) => mixedTargets(16, i + 1));
  assert.ok(new Set(papers.map(String)).size > 1500);
  for (let i = 0; i < 16; i++) {
    const share = papers.filter(p => p[i] === 1).length / papers.length;
    assert.ok(share > .42 && share < .58, `question ${i + 1}: ${share}`);
  }
});

test('draw 0 keeps the order of links made earlier', () => assert.deepEqual(mixedTargets(5, 0), [0, 1, 0, 1, 0]));
test('a new draw fits the link', () => { for (let i = 0; i < 500; i++) { const n = newDraw(); assert.ok(Number.isInteger(n) && n >= 1 && n <= maxDraw); } });

const entry = (word, reading) => ({word, pronunciation: reading.split(' '), blanks: Array.from(word, (_, i) => i + 1)});
const look = (e, targets) => JSON.stringify(Array.from(e.word, (char, i) => targets[i] === 0 ? e.pronunciation[i] : char));
const LIST = [entry('長大', 'ㄓㄤˇ ㄉㄚˋ'), entry('一針一線', 'ㄧ ㄓㄣ ㄧ ㄒㄧㄢˋ'), entry('看哪看', 'ㄎㄢˋ ㄋㄚˇ ㄎㄢˋ'), entry('不敢', 'ㄅㄨˋ ㄍㄢˇ'), entry('左思右想', 'ㄗㄨㄛˇ ㄙ ㄧㄡˋ ㄒㄧㄤˇ')];

test('characters of one word are drawn one by one', () => {
  let both = 0;
  for (let draw = 1; draw <= 500; draw++) {
    const cells = mixedCells(LIST, draw);
    assert.deepEqual(cells.map(c => c.length), LIST.map(e => e.word.length));
    assert.deepEqual(mixedCells(LIST, draw), cells);
    both += cells.filter(c => new Set(c).size === 2).length;
    // 一針一線 and 看哪看 repeat a character: asked both ways, one would print the answer of the other.
    assert.equal(cells[1][0], cells[1][2]);
    assert.equal(cells[2][0], cells[2][2]);
    // No more than three alike in a row, so four different characters always have both.
    assert.equal(new Set(cells[4]).size, 2);
  }
  assert.ok(both / (500 * LIST.length) > .5);
});

test('words that sound or look alike never print the same question', () => {
  const alike = [entry('座位', 'ㄗㄨㄛˋ ㄨㄟˋ'), entry('作位', 'ㄗㄨㄛˋ ㄨㄟˋ'), entry('作為', 'ㄗㄨㄛˋ ㄨㄟˊ'), entry('作為', 'ㄗㄨㄛˋ ㄨㄟˋ'), entry('坐位', 'ㄗㄨㄛˋ ㄨㄟˋ')];
  let changed = 0;
  for (let draw = 1; draw <= 2000; draw++) {
    const cells = mixedCells(alike, draw);
    if (!cells) { changed++; continue; }
    assert.equal(new Set(alike.map((e, i) => look(e, cells[i]))).size, alike.length);
  }
  assert.ok(changed < 1000, `${changed} papers fell back to whole words`);
  // Three single characters with one sound: at most one may ask for the character.
  const singles = [entry('他', 'ㄊㄚ'), entry('她', 'ㄊㄚ'), entry('它', 'ㄊㄚ')];
  for (let draw = 1; draw <= 200; draw++) assert.ok(mixedCells(singles, draw).filter(c => c[0] === 0).length <= 1);
  // Six pairs of two characters and three readings have only five things to show, so one question must repeat.
  assert.equal(mixedCells(['ㄧ', 'ㄨ', 'ㄩ'].flatMap(r => [entry('甲', r), entry('乙', r)]), 1), null);
});

test('characters that are not blank keep both and are not counted', () => {
  const partly = {...entry('一針一線', 'ㄧ ㄓㄣ ㄧ ㄒㄧㄢˋ'), blanks: [2]};
  const kinds = new Set(Array.from({length: 50}, (_, i) => String(mixedCells([partly], i + 1))));
  assert.deepEqual([...kinds].sort(), ['0,0,0,0', '0,1,0,0']);
});

test('a story asks for each character in one way only, on every page', () => {
  const texts = ['陽光', '長大', '光', '大', '樹', '花園', '長'];
  const seen = new Set();
  for (let draw = 1; draw <= 500; draw++) {
    const kinds = mixedCharacters(texts, draw);
    assert.deepEqual([...kinds.keys()], ['陽', '光', '長', '大', '樹', '花', '園']);
    assert.ok(Math.abs([...kinds.values()].filter(v => v === 0).length - 3.5) < 1);
    assert.deepEqual(mixedCharacters(texts, draw), kinds);
    seen.add([...kinds.values()].join(''));
  }
  assert.ok(seen.size > 30, `${seen.size}`);
});
