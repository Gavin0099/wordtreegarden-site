import test from 'node:test';
import assert from 'node:assert/strict';
import {retestScopeKey, recordWrongItems, markMasteredItems, removeRetestItems, pendingRetestItems} from '../edu-hub/site/retest-store.js';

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
test('invalid saved guest data survives all write operations', () => {
  const key = 'edu-retest-bank-v1:guest';
  const wrong = item('行', 'ㄒㄧㄥˊ');
  const id = '行|ㄒㄧㄥˊ';
  for (const damaged of ['[{"word":', '', 'null', '{"word":"行"}']) {
    const s = storage();
    s.setItem(key, damaged);
    assert.deepEqual(pendingRetestItems('guest', s), []);
    assert.equal(recordWrongItems('guest', [wrong], s), false);
    assert.equal(markMasteredItems('guest', [id], s), false);
    assert.equal(removeRetestItems('guest', [id], s), false);
    assert.equal(s.getItem(key), damaged);
  }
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
