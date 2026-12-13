import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const source = (await readFile('edu-hub/site/lesson-catalog.js', 'utf8'))
  .replace("'/zh-worksheet/characterLookup.js'", "'" + new URL('../edu-hub/chinese-runtime/characterLookup.mjs', import.meta.url).href + "'")
  .replace("'/zh-worksheet/learningData.js'", "'" + new URL('../edu-hub/chinese-runtime/learningData.mjs', import.meta.url).href + "'");
const { readImportedLessonCatalog: read } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
const K = 'edu-r11p-curricula-v1', W = 'edu-r11p-workbook-1151-v1';
const lesson = {number: 1, status: 'verified', source: 'synthetic', characters: [{character: '字', kind: 'writing'}]};
const course = {academicYear: 115, publisher: '康軒', grade: 1, semester: 1, sourceVersion: 'synthetic', versionLabel: 'test', expectedLessons: [1,2], lessons: [lesson, {number: 2, status:'unverified'}]};
const storage = values => ({getItem: key => values[key] ?? null});
assert.deepEqual(read(storage({})), {courses: [], status: 'empty'});
assert.equal(read(storage({[K]: JSON.stringify([course])})).courses[0].lessons.length, 1);
assert.equal(read(storage({[K]: JSON.stringify([course])})).status, 'ready');
let partial = read(storage({[K]: JSON.stringify([course]), [W]: '{'}));
assert.equal(partial.status, 'error'); assert.equal(partial.courses.length, 1);
partial = read({getItem: key => { if (key === W) throw Error(); return JSON.stringify([course]); }});
assert.equal(partial.status, 'error'); assert.equal(partial.courses.length, 1);
assert.equal(read(storage({[K]: JSON.stringify([{...course, lessons: [lesson, lesson]}])})).status, 'empty');
partial = read(storage({[K]: JSON.stringify([course]), [W]: JSON.stringify([{...course, expectedLessons: [1,1]}])}));
assert.equal(partial.status, 'error'); assert.equal(partial.courses.length, 1);
assert.equal(read(storage({[K]: JSON.stringify([{...course, publisher: 'unknown'}])})).status, 'empty');
assert.equal(read({getItem: () => {throw Error();}}).status, 'error');
const unusable = {...course, lessons: [{number: 1, status: 'unverified'}]};
partial = read(storage({[K]: JSON.stringify([course]), [W]: JSON.stringify([unusable])}));
assert.equal(partial.status, 'ready'); assert.equal(partial.courses.length, 1);
// A family-supplied JSON file cannot label its own vocabulary as a checked source.
const claimed = {...lesson, titleSource: 'https://example.org', pediaWords: ['木頭'], extensions: ['林木']};
const payload = JSON.stringify([{...course, lessons: [claimed]}]);
assert.deepEqual(read(storage({[K]: payload})).courses[0].lessons, [lesson]);
assert.deepEqual(read(storage({[W]: payload})).courses[0].lessons, [{...lesson, extensions: ['林木']}]);
const later = {...course, versionLabel: 'later', lessons: [lesson]};
assert.equal(read(storage({[K]: JSON.stringify([course]), [W]: JSON.stringify([later])})).courses[0].versionLabel, 'later');
console.log('catalog state tests passed');

// No included books before third-party rights have been established.
const loadIncluded = async data => {
  const code = source.replace('const INCLUDED = null;', 'const INCLUDED = ' + JSON.stringify(data) + ';');
  const {includedCourses} = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
  return includedCourses();
};
assert.ok(source.includes('const INCLUDED = null;'));
assert.deepEqual(await loadIncluded(null), []);
const row = {number:1, writing:'木', recognition:'林'};
const edition = {publisher:'南一', grade:2, lessons:[row]};
const sample = {version:'synthetic', attribution:'test only', editions:[edition]};
const book = (await loadIncluded(sample))[0];
assert.deepEqual(book.expectedLessons, [1]);
assert.equal(book.lessons[0].characters[1].kind, 'recognition');
for (const change of [{attribution:''}, {editions:[edition,edition]},
  {editions:[{...edition, lessons:[row,row]}]},
  {editions:[{...edition, lessons:[{...row, recognition:'木'}]}]},
  {editions:[{...edition, publisher:'unknown'}]}]) {
  await assert.rejects(loadIncluded({...sample, ...change}));
}
