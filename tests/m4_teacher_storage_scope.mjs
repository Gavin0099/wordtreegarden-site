import { strict as assert } from 'node:assert';

const map = new Map();
globalThis.localStorage = {
  get length() { return map.size; },
  key(i) { return [...map.keys()][i] ?? null; },
  getItem(k) { return map.get(k) ?? null; },
  setItem(k, v) { map.set(k, String(v)); },
  removeItem(k) { map.delete(k); },
};
let valid = true;
globalThis.window = {teacherRequireGuest() { if (!valid) throw Error('scope invalid'); }};
const { localStorage: scoped } = await import('../edu-hub/teacher/localStorage.mjs');
scoped.setItem('record', 'guest');
window.teacherFamily = {ownerId:'owner-a', sessionId:'session-a', familyId:'family-a', childId:'child-a'};
assert.equal(scoped.getItem('record'), null);
scoped.setItem('record', 'child-a');
window.teacherFamily = {ownerId:'owner-a', sessionId:'session-a', familyId:'family-a', childId:'child-b'};
assert.equal(scoped.getItem('record'), null);
scoped.setItem('record', 'child-b');
window.teacherFamily = {ownerId:'owner-a', sessionId:'session-b', familyId:'family-a', childId:'child-a'};
assert.equal(scoped.getItem('record'), null);
window.teacherFamily = {ownerId:'owner-b', sessionId:'session-a', familyId:'family-b', childId:'child-a'};
assert.equal(scoped.getItem('record'), null);
valid = false;
assert.throws(() => scoped.getItem('record'));
assert.throws(() => scoped.setItem('record', 'unsafe'));
valid = true;
delete window.teacherFamily;
assert.equal(scoped.getItem('record'), 'guest');
console.log('synthetic teacher storage namespace isolation: PASS');
