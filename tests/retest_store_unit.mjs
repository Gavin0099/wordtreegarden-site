import test from 'node:test';
import assert from 'node:assert/strict';
import {retestScopeKey, recordWrongItems, markMasteredItems, pendingRetestItems} from '../edu-hub/site/retest-store.js';

const storage = () => { const m = new Map(); return {getItem:k => m.get(k) ?? null, setItem:(k,v) => m.set(k,v)}; };
const item = (word, reading, lessonLabel = '第一課') => ({word, readings:[reading], lessonLabel});
test('identity isolation and invalid scope', () => {
  const s = storage();
  const keys = [retestScopeKey({ok:true,value:null}), retestScopeKey({ok:true,mode:'signed-in-local',value:'u'}), ...['A','B'].map(child => retestScopeKey({ok:true,value:JSON.stringify(['u','s',  'f',child])}, {owner:'u',family:'f',child}))];
  assert.equal(new Set(keys).size, 4);
  assert.equal(retestScopeKey({ok:false}), null);
  // Contradictory or unconfirmed identities never fall back to guest or another child.
  assert.equal(retestScopeKey({ok:true,value:null}, {owner:'u',family:'f',child:'A'}), null);
  assert.equal(retestScopeKey({ok:true,value:JSON.stringify(['u','s','f','B'])}, {owner:'u',family:'f',child:'A'}), null);
  for (const session of [null, '']) assert.equal(retestScopeKey({ok:true,value:JSON.stringify(['u',session,'f','A'])}, {owner:'u',family:'f',child:'A'}), null);
  assert.equal(retestScopeKey({ok:true,value:'u'}, {owner:'u',family:'f',child:'A'}), null);
  assert.equal(retestScopeKey({ok:true,mode:'signed-in-local',value:'u'}, {owner:'u',family:'f',child:'A'}), null);
  // A new session for the same child keeps the same bank.
  assert.equal(retestScopeKey({ok:true,value:JSON.stringify(['u','s2','f','A'])}, {owner:'u',family:'f',child:'A'}), keys[2]);
  assert.equal(recordWrongItems(null, [item('行','ㄒㄧㄥˊ')], s), false);
  for (const [i,k] of keys.entries()) recordWrongItems(k, [item(String(i), 'ㄒㄧㄥˊ')], s);
  keys.forEach((k,i) => assert.equal(pendingRetestItems(k,s)[0].word, String(i)));
});
test('write failure is reported', () => {
  const broken = {getItem:() => null, setItem:() => { throw new Error('quota'); }};
  assert.equal(recordWrongItems('guest', [item('行','ㄒㄧㄥˊ')], broken), false);
  assert.equal(markMasteredItems('guest', ['行|ㄒㄧㄥˊ'], broken), false);
});
test('storage access errors and corrupt JSON never overwrite data', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  try {
    Object.defineProperty(globalThis, 'localStorage', {configurable:true, get() { throw new Error('SecurityError'); }});
    assert.equal(recordWrongItems('guest', []), false);
    assert.deepEqual(pendingRetestItems('guest'), []);
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  }
  let raw = '{broken';
  const s = {getItem:() => raw, setItem:(_k, v) => { raw = v; }};
  assert.equal(recordWrongItems('guest', [] , s), false);
  assert.equal(markMasteredItems('guest', [], s), false);
  assert.equal(raw, '{broken');
  const quota = {getItem:() => null, setItem:() => { throw new DOMException('full', 'QuotaExceededError'); }};
  assert.equal(recordWrongItems('guest', [], quota), false);
});
test('readings, lessons, mastery and recurrence', () => {
  const s = storage(), k = 'guest';
  recordWrongItems(k, [item('行','ㄒㄧㄥˊ')], s);
  recordWrongItems(k, [item('行','ㄒㄧㄥˊ','第二課'), item('行','ㄏㄤˊ')], s);
  let bank = pendingRetestItems(k,s);
  assert.equal(bank.length, 2); assert.equal(bank[0].missCount, 2);
  assert.deepEqual(bank[0].lessonLabels, ['第一課','第二課']);
  markMasteredItems(k,[bank[0].id],s); assert.equal(pendingRetestItems(k,s).length,1);
  recordWrongItems(k,[item('行','ㄒㄧㄥˊ')],s);
  bank = pendingRetestItems(k,s); assert.equal(bank.length,2); assert.equal(bank[0].missCount,3);
});
