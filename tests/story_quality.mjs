// Every built-in lesson passage must carry an independent review of exactly this text and these readings.
// It proves that a review happened and is still valid; it does not judge the language itself.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const source = await read('../edu-hub/site/context-exam-lesson-stories.js');
const {contextExamLessonStories: stories} = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
const registry = JSON.parse(await read('../docs/story-quality/reviews.json'));
const box = {window: {}};
vm.runInNewContext(await read('../edu-hub/chinese-runtime/db_core.js'), box);
const known = character => new Set([box.window.MOE_DATA[character]?.zhuyin].flat()
  .filter(value => typeof value === 'string').flatMap(value => value.split('<br>')).map(value => value.trim()).filter(Boolean)).size;

const DIMENSIONS = ['natural', 'level', 'story', 'fact', 'fused', 'whole'];
const digest = value => createHash('sha256').update(value).digest('hex').slice(0, 16);
export const textHash = story => digest([story.title, ...story.paragraphs].join('\n'));
export const readingHash = story => digest(Object.entries(story.readings).map(([key, value]) => key + value).sort().join('|'));
const han = text => [...text].filter(c => /\p{Script=Han}/u.test(c));
// Sentences the first review rejected. They may not come back in any passage.
const REJECTED = ['竟連飄過水面', '一點也不難忘', '可愛的證明', '一時的悲傷不會永遠留著', '免得褲子摩擦掉漆', '等老師按住鍋柄', '會移動的鈔票', '鑿開線索', '他說得慷慨', '不必替鳥買藥'];
const LONGEST = grade => grade <= 2 ? 40 : grade <= 4 ? 50 : 60;

export function problems(list, entries) {
  const out = [], byId = new Map(entries.map(entry => [entry.id, entry]));
  if (byId.size !== entries.length) out.push('duplicate review');
  for (const story of list) {
    const entry = byId.get(story.id), add = why => out.push(`${story.id}: ${why}`);
    const text = story.paragraphs.join('');
    for (const phrase of REJECTED) if (text.includes(phrase)) add(`rejected sentence is back: ${phrase}`);
    for (const sentence of text.split(/[。！？]/u)) if (han(sentence).length > LONGEST(story.grade)) add(`sentence too long: ${sentence.slice(0, 16)}`);
    story.paragraphs.forEach((paragraph, index) => [...paragraph].forEach((c, position) => {
      if (/\p{Script=Han}/u.test(c) && known(c) !== 1 && !story.readings[`${index}:${position}`]) add(`no reading for ${c} at ${index}:${position}`);
    }));
    if (!entry) { add('no review'); continue; }
    if (entry.text !== textHash(story)) add('text changed after review');
    if (entry.readings !== readingHash(story)) add('readings changed after check');
    if (typeof entry.writer !== 'string' || !entry.writer.trim()) add('no writer identity');
    if (!entry.reviews?.length) add('no reviewer');
    for (const review of entry.reviews || []) {
      if (typeof review.by !== 'string' || !review.by.trim()) add('no reviewer identity');
      if (typeof review.by === 'string' && typeof entry.writer === 'string' && review.by.trim() && review.by.trim() === entry.writer.trim()) add('writer approved own text');
      for (const dimension of DIMENSIONS) if (review.fail?.includes(dimension) || !review.pass?.includes(dimension)) add(`${dimension} not passed`);
    }
    if (entry.open?.some(issue => issue.sev !== 'P2')) add('open P0 or P1');
    if (entry.open?.some(issue => issue.sev === 'P2' && !issue.accepted)) add('P2 without a reason');
  }
  for (const id of byId.keys()) if (!list.some(story => story.id === id)) out.push(`${id}: review without a story`);
  return out;
}

test('every lesson passage has a current independent review', () => {
  assert.equal(stories.length, 194);
  assert.deepEqual(problems(stories, registry.stories), []);
});

test('the gate rejects stale, missing and self-approved reviews', () => {
  const story = structuredClone(stories[0]), entry = registry.stories.find(x => x.id === story.id);
  const fails = (changeStory, changeEntry, pattern) => {
    const s = structuredClone(story), e = structuredClone(entry); changeStory(s); changeEntry(e);
    assert.match(problems([s], [e]).join('\n'), pattern);
  };
  const same = () => {};
  assert.deepEqual(problems([story], [entry]), []);
  fails(s => { s.paragraphs[0] += '好。'; }, same, /text changed/);
  fails(s => { s.title += '新'; }, same, /text changed/);
  fails(s => { s.readings[Object.keys(s.readings)[0]] = 'ㄅ'; }, same, /readings changed/);
  fails(s => { delete s.readings[Object.keys(s.readings)[0]]; }, same, /readings changed|no reading/);
  fails(same, e => { e.reviews[0].by = e.writer = 'x'; }, /own text/);
  fails(same, e => { e.reviews = []; }, /no reviewer/);
  fails(same, e => { delete e.writer; }, /no writer identity/);
  fails(same, e => { delete e.reviews[0].by; }, /no reviewer identity/);
  fails(same, e => { e.reviews[0].pass = e.reviews[0].pass.slice(1); }, /natural not passed/);
  fails(same, e => { e.open = [{sev: 'P1'}]; }, /open P0 or P1/);
  assert.match(problems([story], []).join(), /no review/);
});

test('an unusual word alone is not rejected', () => {
  const s = structuredClone(stories[0]); s.paragraphs = ['小狗竟連最愛的骨頭都不看一眼。', '原來牠生病了。'];
  assert.ok(!problems([s], []).some(line => /rejected sentence/.test(line)));
});
