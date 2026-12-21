// Build with python tools/build_site.py --out .cur-wave1-build before running node --test.
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {checkedLessonScope, sendLessonToTool, consumeLessonForTool} from '../edu-hub/site/lesson-transfer.js';

const KEY = 'edu-lesson-tool-transfer-v1';
const selection = {publisher: '康軒', academicYear: 115, grade: 2, semester: 1,
  catalogId: 'catalog-test', editionId: 'edition-test', sourceType: 'textbook',
  lessons: [{number: 9, title: '大象'}], text: '象', contentKind: 'writing', extensions: []};

function localIdentity({authenticated = true, pending = false} = {}) {
  return authenticated ? {
    status:'valid', account:'fixture-owner', session:'fixture-session', expires:Date.now()/1000+3600,
    child:null, pending
  } : {status:'guest'};
}

function setup() {
  const storage = new Map();
  const local = new Map();
  globalThis.sessionStorage = {getItem: k => storage.get(k) ?? null, setItem: (k,v) => storage.set(k,v),
    removeItem: k => storage.delete(k)};
  globalThis.localStorage = {get length() { return local.size; }, key: i => [...local.keys()][i] ?? null,
    getItem: k => local.get(k) ?? null, setItem: (k,v) => local.set(k,v),
    removeItem: k => local.delete(k), clear: () => local.clear()};
  globalThis.location = {assign(path) { this.pathname = path; }};
  globalThis.window = {EduWeek: {readScope: () => ({ok: true, value: null})}};
  return storage;
}

test('cached authentication token fails closed for guest scope', () => {
  setup();
  assert.deepEqual(checkedLessonScope(), {ok:true, value:null});
  localStorage.setItem('sb-test-auth-token', 'cached-token');
  assert.equal(checkedLessonScope(), null);
  localStorage.clear();
  localStorage.setItem('write-practice-auth:test', 'cached-token');
  assert.equal(checkedLessonScope(), null);
});

test('unavailable cached child fails closed', () => {
  setup();
  const identity = {owner:'o', session:'s', family:'f', child:'c'};
  window.EduWeek.readScope = () => ({ok:true, value:JSON.stringify(Object.values(identity))});
  window.EduFamilyLearning = {active:() => true, selection:() => identity, store:{curriculumPreference:() => null}};
  window.EduFamilySync = {getState:() => ({authenticated:true, enabled:true, activeChild:'c', phase:'unavailable'})};
  assert.equal(checkedLessonScope(), null);
});

test('empty transfer waits for bridge readiness before draft initialization', async () => {
  setup();
  let release;
  window.EduFamilyLearning = {active:() => false, ready:new Promise(resolve => { release = resolve; })};
  window.EduFamilySync = {getState:() => ({authenticated:true, enabled:false, phase:'ready'}),
    getToolIdentity:() => localIdentity()};
  let finished = false;
  const receiving = consumeLessonForTool('worksheet').then(result => { finished = true; return result; });
  await Promise.resolve();
  assert.equal(finished, false);
  release();
  assert.equal((await receiving).reason, 'empty');
  assert.equal(checkedLessonScope()?.mode, 'signed-in-local');
});

test('signed-in local scope is stable, isolated, and revoked on logout or child activation', async () => {
  const storage = setup();
  let state = {authenticated:true, enabled:false, phase:'ready', pending:false};
  let active = false;
  window.EduFamilySync = {getState:() => state, getToolIdentity:() => localIdentity(state)};
  window.EduFamilyLearning = {active:() => active, ready:Promise.resolve()};
  assert.equal(checkedLessonScope(), null);
  await window.EduFamilyLearning.ready;
  const local = checkedLessonScope();
  assert.equal(local.mode, 'signed-in-local');
  assert.notEqual(local.value, null);
  assert.equal(checkedLessonScope().value, local.value);
  assert.equal((await sendLessonToTool(selection, 'worksheet')).ok, true);
  assert.equal((await consumeLessonForTool('worksheet')).scope, local.value);
  state.pending = true;
  assert.equal(checkedLessonScope(), null);
  state.pending = false;
  state = {authenticated:false, enabled:false, phase:'guest'};
  assert.equal(checkedLessonScope().value, null);
  assert.equal(storage.has('edu-signed-in-local-scope-v1'), false);
  state = {authenticated:true, enabled:false, phase:'ready'};
  assert.equal(checkedLessonScope().value, local.value);
  active = true;
  assert.equal(checkedLessonScope(), null);
  assert.equal(storage.has('edu-signed-in-local-scope-v1'), false);
});

test('V2 round-trips all four kinds, single/multiple lessons and intact words', async () => {
  const storage = setup(), ids = new Set();
  for (const [kind, text] of Object.entries({writing: '象', recognition: '林', both: '象林', extension: '大象\n樹林'})) {
    const input = {...selection, contentKind: kind, text};
    if (kind !== 'writing') input.lessons = [...input.lessons, {number: 10, title: '樹林'}];
    if (kind === 'extension') input.extensions = ['大象', '樹林'];
    const sent = await sendLessonToTool(input, 'exam');
    assert.equal(sent.ok, true);
    assert.ok(sent.transferId && !ids.has(sent.transferId));
    ids.add(sent.transferId);
    assert.equal(location.pathname, '/tools/chinese-exam/');
    const raw = storage.get(KEY);
    assert.deepEqual(JSON.parse(raw).selection, input);
    const received = await consumeLessonForTool('exam');
    assert.equal(received.version, 2);
    assert.equal(received.scope, null);
    assert.deepEqual(received.selection, input);
    assert.deepEqual(await consumeLessonForTool('exam'), {ok:false, reason:'empty'});
    storage.set(KEY, raw);
    assert.equal((await consumeLessonForTool('exam')).reason, 'replayed');
  }
});

test('V1 text-only fallback and explicit rejection reasons', async () => {
  const storage = setup();
  location.pathname = '/tools/chinese-worksheet/';
  const legacy = {version:1, text:'山水', kind:'writing', scope:null, target:'worksheet', createdAt:Date.now()};
  const consume = async value => {
    storage.set(KEY, typeof value === 'string' ? value : JSON.stringify(value));
    return consumeLessonForTool('worksheet');
  };
  const old = await consume(legacy);
  assert.equal(old.selection, null);
  assert.equal(old.text, '山水');
  assert.match(old.message, /重新選擇課次/);
  for (const [value, reason] of [
    [{...legacy, createdAt:Date.now()-300001}, 'expired'], [{...legacy, target:'exam'}, 'target_mismatch'],
    ['{broken', 'invalid'], [{...legacy, text:3}, 'invalid'], [{...legacy, scope:undefined}, 'invalid'],
    [{...legacy, version:2, selection}, 'invalid'], [{...legacy, version:2, transferId:'t', selection:{...selection, lessons:[]}}, 'invalid']
  ]) assert.deepEqual(await consume(value), {ok:false, reason});
  location.pathname = '/tools/chinese-exam/';
  assert.equal((await consume(legacy)).reason, 'target_mismatch');
});

test('year alias and provenance validation', async () => {
  setup();
  const input = {...selection, year:114, semester:2, sourceType:'original-practice', catalogId:'garden-114-2-v1'};
  delete input.academicYear;
  assert.equal((await sendLessonToTool(input, 'worksheet')).ok, true);
  assert.equal((await consumeLessonForTool('worksheet')).selection.academicYear, 114);
  assert.equal((await sendLessonToTool({...input, sourceType:'textbook'}, 'worksheet')).reason, 'invalid');
});

test('child switch/logout, guest to child, and switch while sending or receiving', async () => {
  const storage = setup();
  let child = 'A';
  window.EduWeek.readScope = () => ({ok:true, value:child && JSON.stringify(['owner','session','family',child])});
  window.EduFamilyLearning = {active:() => !!child, selection:() => ({owner:'owner',session:'session',family:'family',child}), store:{curriculumPreference:() => null}};
  window.EduFamilySync = {getState:() => ({authenticated:!!child, enabled:!!child, activeChild:child})};
  for (const [from,to] of [['A','B'], ['A',null], [null,'A']]) {
    child = from;
    assert.equal((await sendLessonToTool(selection,'worksheet')).ok, true);
    child = to;
    assert.equal((await consumeLessonForTool('worksheet')).reason, 'scope_mismatch');
    assert.equal(storage.has(KEY), false);
  }
  child = 'A';
  const sending = sendLessonToTool(selection,'exam');
  child = 'B';
  assert.equal((await sending).reason, 'scope_mismatch');
  assert.equal(storage.has(KEY), false);
  await sendLessonToTool(selection,'exam');
  const receiving = consumeLessonForTool('exam');
  child = null;
  assert.equal((await receiving).reason, 'scope_mismatch');
  window.EduFamilySync.getState = () => ({configured:true, authenticated:false, enabled:false, phase:'unavailable'});
  assert.equal((await sendLessonToTool(selection,'exam')).reason, 'scope_mismatch');
  assert.equal(storage.has(KEY), false);
});

test('Browser picker restoration, delayed catalog, provenance and management entry', () => {
  execFileSync('python', ['tests/ux300_cur_picker.py', process.env.CUR_BUILD_DIR || '.cur-wave1-build',
    process.env.CUR_BROWSER_CHANNEL || 'chrome'], {stdio:'inherit'});
});
