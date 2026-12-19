import test from 'node:test';
import assert from 'node:assert/strict';
import {retestScopeKey, retestId, readRetestBankResult, recordWrongItems, markMasteredItems, pendingRetestItems} from '../edu-hub/site/retest-store.js';
const locks = () => { let chain = Promise.resolve(); return {request:(name, fn) => (chain = chain.then(fn, fn))}; };
const storage = () => { const m = new Map(); return {getItem:k => m.get(k) ?? null, setItem:(k,v) => m.set(k,v)}; };
const item = (word, reading, lessonLabel = '一') => ({word, readings:[reading], lessonLabel});
const persisted = s => JSON.parse(s.getItem('edu-retest-bank-v1:guest'));
test('identity isolation and invalid scope', async () => {
  const s = storage(), o = {storage:s, locks:locks()};
  const keys = [retestScopeKey({ok:true,value:null}), retestScopeKey({ok:true,mode:'signed-in-local',value:'u'}), ...['A','B'].map(child => retestScopeKey({ok:true,value:JSON.stringify(['u','s','f',child])}, {owner:'u',family:'f',child}))];
  assert.equal(new Set(keys).size, 4);
  assert.equal(retestScopeKey({ok:false}), null);
  assert.equal(retestScopeKey({ok:true,value:null}, {owner:'u',family:'f',child:'A'}), null);
  assert.equal(retestScopeKey({ok:true,value:JSON.stringify(['u','s','f','B'])}, {owner:'u',family:'f',child:'A'}), null);
  for (const session of [null, '']) assert.equal(retestScopeKey({ok:true,value:JSON.stringify(['u',session,'f','A'])}, {owner:'u',family:'f',child:'A'}), null);
  assert.equal(retestScopeKey({ok:true,value:'u'}, {owner:'u',family:'f',child:'A'}), null);
  assert.equal(retestScopeKey({ok:true,mode:'signed-in-local',value:'u'}, {owner:'u',family:'f',child:'A'}), null);
  assert.equal(retestScopeKey({ok:true,value:JSON.stringify(['u','s2','f','A'])}, {owner:'u',family:'f',child:'A'}), keys[2]);
  assert.equal((await recordWrongItems(null, [item('山','ㄕㄢ')], o)).reason, 'read');
  for (const [i,k] of keys.entries()) await recordWrongItems(k, [item(String(i), 'ㄕㄢ')], o);
  keys.forEach((k,i) => assert.equal(pendingRetestItems(k,s)[0].word, String(i)));
});
test('write failure is reported', async () => {
  const o = {storage:{getItem:() => null, setItem:() => { throw new Error('quota'); }}, locks:locks()};
  assert.equal((await recordWrongItems('guest', [item('山','ㄕㄢ')], o)).reason, 'write');
  assert.equal((await markMasteredItems('guest', ['x'], o)).reason, 'write');
});
test('storage access errors and corrupt JSON never overwrite data', async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  try {
    Object.defineProperty(globalThis, 'localStorage', {configurable:true, get() { throw new Error('SecurityError'); }});
    assert.equal((await recordWrongItems('guest', [], {locks:locks()})).reason, 'read');
    assert.deepEqual(pendingRetestItems('guest'), []);
  } finally { if (original) Object.defineProperty(globalThis, 'localStorage', original); else delete globalThis.localStorage; }
  let raw = '{broken';
  const s = {getItem:() => raw, setItem:(_k, v) => { raw = v; }}, o = {storage:s, locks:locks()};
  assert.equal((await recordWrongItems('guest', [], o)).reason, 'read');
  assert.equal((await markMasteredItems('guest', [], o)).reason, 'read');
  assert.equal(raw, '{broken');
  assert.equal((await recordWrongItems('guest', [], {storage:{getItem:() => null, setItem:() => { throw new Error('quota'); }}, locks:locks()})).reason, 'write');
});
test('readings, lessons, mastery and recurrence', async () => {
  const s = storage(), o = {storage:s, locks:locks()};
  await recordWrongItems('guest', [item('山','ㄕㄢ')], o);
  await recordWrongItems('guest', [item('山','ㄕㄢ','二'), item('山','ㄙㄢ')], o);
  let bank = pendingRetestItems('guest',s);
  assert.equal(bank.length, 2); assert.equal(bank[0].missCount, 2);
  assert.deepEqual(bank[0].lessonLabels, ['一','二']);
  await markMasteredItems('guest',[{id:bank[0].id, missVersion:bank[0].missVersion}],o);
  assert.equal(pendingRetestItems('guest',s).length,1);
  await recordWrongItems('guest',[item('山','ㄕㄢ')],o);
  bank = pendingRetestItems('guest',s); assert.equal(bank.length,2); assert.equal(bank[0].missCount,3);
});
test('test_concurrent_record_with_lock_keeps_both', async () => {
  const s = storage(), o = {storage:s, locks:locks()};
  await Promise.all(['甲','乙'].map(w => recordWrongItems('guest',[item(w,'x')],o)));
  assert.equal(persisted(s).length,2);
});
test('test_stale_mastery_rejected', async () => {
  const s = storage(), o = {storage:s, locks:locks()};
  const first = await recordWrongItems('guest',[item('山','x')],o);
  const {id, missVersion} = first.items[0];
  await recordWrongItems('guest',[item('山','x')],o);
  assert.deepEqual((await markMasteredItems('guest',[{id,missVersion}, id],o)).rejected,[id,id]);
  assert.equal(persisted(s)[0].mastered,false);
});
test('test_bad_rows_isolated_and_preserved', async () => {
  const s = storage(); s.setItem('edu-retest-bank-v1:guest', JSON.stringify([null,{}, {word:'山',readings:['ㄕㄢ'],id:'x'}]));
  const r = readRetestBankResult('guest',s); assert.equal(r.items.length,1); assert.equal(r.invalid,2);
  await recordWrongItems('guest',[item('山','ㄕㄢ')],{storage:s,locks:locks()});
  assert.deepEqual(persisted(s).slice(1),[null,{}]);
});
test('test_pipe_collision_distinct_ids', async () => {
  assert.notEqual(retestId('a|b',['c']),retestId('a',['b|c']));
  const s = storage(), o = {storage:s,locks:locks()};
  await recordWrongItems('guest',[item('a|b','c')],o);
  await recordWrongItems('guest',[item('a','b|c')],o);
  assert.equal(persisted(s).length,2);
});
test('test_legacy_pipe_ids_normalized', async () => {
  const s = storage(); s.setItem('edu-retest-bank-v1:guest',JSON.stringify([{word:'山',readings:['x'],id:'old',missCount:2},{word:'山',readings:['x'],id:'other',missCount:3}]));
  const r = readRetestBankResult('guest',s); assert.equal(r.items.length,1); assert.equal(r.items[0].missCount,5);
  await recordWrongItems('guest',[],{storage:s,locks:locks()}); assert.equal(persisted(s)[0].missCount,5);
});
test('test_no_locks_write_fails_storage_unchanged', async () => {
  const s = storage(); s.setItem('edu-retest-bank-v1:guest','[]');
  assert.equal((await recordWrongItems('guest',[item('山','x')],{storage:s,locks:{}})).reason,'no-locks');
  assert.equal(s.getItem('edu-retest-bank-v1:guest'),'[]');
});
test('test_identity_lost_inside_lock_no_write', async () => {
  const s = storage(); s.setItem('edu-retest-bank-v1:guest','[]');
  assert.equal((await recordWrongItems('guest',[item('山','x')],{storage:s,locks:locks(),stillValid:() => false})).reason,'identity');
  assert.equal(s.getItem('edu-retest-bank-v1:guest'),'[]');
});
test('test_duplicate_row_with_object_updatedAt_keeps_bank', async () => {
  const s = storage();
  s.setItem('edu-retest-bank-v1:guest', JSON.stringify([
    {word:'a', readings:['x'], missCount:2, updatedAt:'2026-01-01', lessonLabel:'first'},
    {word:'a', readings:['x'], missCount:3, updatedAt:{}, lessonLabel:{}, lessonLabels:['second', null]},
    {word:'a', readings:['x'], missCount:1, updatedAt:{toString:null}},
    {word:'b', readings:['y'], missCount:1, updatedAt:{toString:null}}
  ]));
  const r = readRetestBankResult('guest', s);
  assert.equal(r.ok, true); assert.equal(r.items.length, 2);
  assert.equal(r.items[0].missCount, 6); assert.deepEqual(r.items[0].lessonLabels, ['first', 'second']);
  assert.equal(r.items[0].lessonLabel, 'first'); assert.equal(r.items[1].updatedAt, '');
  const saved = await recordWrongItems('guest', [item('a', 'x')], {storage:s, locks:locks()});
  assert.equal(saved.ok, true); assert.equal(persisted(s)[0].missCount, 7);
});
test('test_row_throwing_during_normalize_isolated', () => {
  const original = JSON.parse;
  const bad = {word:'bad', readings:['x'], get lessonLabels() { throw new Error('bad row'); }};
  try {
    JSON.parse = () => [bad, {word:'good', readings:['y']}];
    const r = readRetestBankResult('guest', {getItem:() => '[]'});
    assert.equal(r.ok, true); assert.equal(r.items.length, 1); assert.equal(r.items[0].word, 'good');
    assert.equal(r.invalid, 1); assert.equal(r.raw.length, 0); assert.equal(r.droppedInvalid, 1);
  } finally { JSON.parse = original; }
  const s = storage();
  s.setItem('edu-retest-bank-v1:guest', '[{"word":"bad","readings":["x"],"missCount":1e400},{"word":"good","readings":["y"]}]');
  const r = readRetestBankResult('guest', s);
  assert.equal(r.ok, true); assert.equal(r.invalid, 1); assert.equal(r.items[0].word, 'good');
});
test('test_raw_bad_rows_capped_at_200', async () => {
  const s = storage();
  s.setItem('edu-retest-bank-v1:guest', JSON.stringify([...Array(250).fill(null), {word:'good', readings:['x']}]));
  const r = readRetestBankResult('guest', s);
  assert.equal(r.invalid, 250); assert.equal(r.raw.length, 200); assert.equal(r.droppedInvalid, 50);
  const saved = await recordWrongItems('guest', [], {storage:s, locks:locks()});
  assert.equal(saved.ok, true); assert.equal(saved.droppedInvalid, 50);
  assert.equal(persisted(s).length, 201); assert.equal(persisted(s).filter(x => x === null).length, 200);
});
test('invalid rows obey the UTF-8 byte budget and later small rows survive', async () => {
  const s = storage();
  s.setItem('edu-retest-bank-v1:guest', JSON.stringify([{bad:'x'.repeat(100 * 1024)}, {bad:'字'.repeat(10000)}, null, {word:'good', readings:['x']}]));
  const r = readRetestBankResult('guest', s);
  assert.equal(r.invalid, 3); assert.equal(r.droppedInvalid, 1); assert.equal(r.raw.length, 2);
  assert.ok(new TextEncoder().encode(JSON.stringify(r.raw)).length <= 65536);
  const saved = await recordWrongItems('guest', [], {storage:s, locks:locks()});
  assert.equal(saved.ok, true); assert.equal(saved.droppedInvalid, 1); assert.equal(persisted(s).length, 3);
});

test('legacy extras do not consume capacity, and an oversized write leaves the bank intact', async () => {
  const s = storage(), options = {storage:s, locks:locks()};
  const key = 'edu-retest-bank-v1:guest';
  const extra = '資料'.repeat(150_000);
  s.setItem(key, JSON.stringify([{...item('木', 'ㄇㄨˋ'), legacyPayload:extra}]));

  assert.equal((await recordWrongItems('guest', [item('林', 'ㄌㄧㄣˊ')], options)).ok, true);
  assert.deepEqual(persisted(s).map(row => row.word), ['木', '林']);
  assert.equal(persisted(s)[0].legacyPayload, undefined);

  const saved = s.getItem(key);
  assert.deepEqual(await recordWrongItems('guest', [item('水', 'ㄕㄨㄟˇ', extra)], options), {ok:false, reason:'capacity'});
  assert.equal(s.getItem(key), saved);
});
