import test from 'node:test';
import assert from 'node:assert/strict';

class Target {
  constructor() { this.events = new Map(); this.dataset = {}; this.children = []; this.parentNode = null; this.hidden = false; }
  addEventListener(type, fn) { if (!this.events.has(type)) this.events.set(type, new Set()); this.events.get(type).add(fn); }
  removeEventListener(type, fn) { this.events.get(type)?.delete(fn); }
  dispatch(type, event = {}) { event.target ??= this; for (const fn of this.events.get(type) || []) fn(event); }
  appendChild(el) { this.children.push(el); el.parentNode = this; }
  prepend(el) { this.children.unshift(el); el.parentNode = this; }
  contains(el) { return this === el || this.children.includes(el); }
  setAttribute(k, v) { this[k] = v; }
  remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(x => x !== this); this.parentNode = null; }
}
const classes = new Set();
globalThis.document = new Target();
document.documentElement = new Target();
document.documentElement.classList = {add: x => classes.add(x), remove: x => classes.delete(x),
  toggle: (x, value) => value ? classes.add(x) : classes.delete(x), contains: x => classes.has(x)};
document.head = new Target(); document.body = new Target(); document.createElement = () => new Target();
globalThis.window = new Target();
const {createPrivateSurface, __test} = await import('../edu-hub/site/private-surface.js');
const valid = (identityKey = 'A', bindingKey = identityKey) => ({status:'valid', identityKey, bindingKey});
function setup(initial = valid()) {
  __test.__resetForTest(); classes.clear();
  let current = initial, epoch = 0, nextId = 0;
  const scheduled = new Map(), cleared = [];
  const clock = {now:() => 100000, setTimeout(fn, delay) { const id = ++nextId; scheduled.set(id, {fn, delay}); return id; },
    clearTimeout: id => scheduled.delete(id), setInterval: () => ++nextId, clearInterval() {}};
  const guard = {readToolScope:() => current, captureToolScope:() => ({...current, epoch}),
    checkToolScope:t => current.status === 'valid' && t.epoch === epoch && t.identityKey === current.identityKey && t.bindingKey === current.bindingKey ? current : {status:'invalid'}};
  const surface = createPrivateSurface({name:'test', clear:r => cleared.push(r), clock, guard});
  return {surface, cleared, scheduled, set(value) { if (value.status === 'invalid' || (current.identityKey && value.identityKey && current.identityKey !== value.identityKey)) epoch++; current = value; }};
}
test('test_same_identity_pause_and_resume_visible', () => {
  const e = setup(); assert.equal(e.surface.state(), 'paused'); e.surface.check();
  e.set({...valid(), status:'transient'}); assert.equal(e.surface.check(), 'paused'); assert.deepEqual(e.cleared, []);
  assert.equal(classes.has('private-visible'), false); e.set(valid()); e.surface.check(); assert.equal(classes.has('private-visible'), true);
});
test('test_invalid_ephemeral_and_recovery_clear', () => {
  const e = setup(); e.surface.check(); e.set({status:'invalid'}); e.surface.check(); e.surface.check();
  assert.deepEqual(e.cleared, ['invalid']); assert.equal(e.surface.allowOutput(), true); assert.equal(e.surface.allowPrivateRead(), false);
  e.set(valid()); e.surface.check(); assert.deepEqual(e.cleared, ['invalid', 'identity-changed']);
});
test('test_identity_switch_clears', () => {
  const e = setup(); e.surface.check(); e.set(valid('B')); e.surface.check(); assert.deepEqual(e.cleared, ['identity-changed']);
});
test('test_capture_pause_invalid_switch_and_ephemeral_generation_false', () => {
  const e = setup(); let token = e.surface.capture(); e.set({...valid(), status:'transient'}); assert.equal(token.still(), false);
  e.set(valid()); token = e.surface.capture(); e.set({status:'invalid'}); assert.equal(token.still(), false);
  token = e.surface.capture(); assert.equal(token.still(), true); e.set(valid()); assert.equal(token.still(), false);
  token = e.surface.capture(); e.set(valid('B')); assert.equal(token.still(), false);
});
test('test_print_paused_blocked_and_finally_removed', () => {
  const e = setup({...valid(), status:'transient'}); let count = 0;
  e.surface.print(() => count++); assert.equal(count, 0); e.set(valid());
  assert.throws(() => e.surface.print(() => { count++; assert.ok(classes.has('print-allowed')); throw Error('print'); }));
  assert.equal(count, 1); assert.equal(classes.has('print-allowed'), false);
});
test('test_track_invalid_closes_and_revokes', () => {
  const e = setup(); let closed = 0; const revoked = []; const original = URL.revokeObjectURL;
  URL.revokeObjectURL = url => revoked.push(url);
  try { e.surface.check(); e.surface.track({window:{close:() => closed++}, url:'blob:test'}); e.set({status:'invalid'}); e.surface.check();
    assert.equal(closed, 1); assert.deepEqual(revoked, ['blob:test']); } finally { URL.revokeObjectURL = original; }
});
test('native print permission is removed on restriction and never restored when the surface resumes', () => {
  const e = setup();
  e.surface.check();
  for (const restricted of [{...valid(), status:'transient'}, {status:'invalid'}, valid('B', 'new-session')]) {
    window.dispatch('beforeprint');
    assert.ok(classes.has('print-allowed'));
    e.set(restricted);
    window.dispatch('edu-family-sync-changed');
    assert.equal(classes.has('print-allowed'), false);
    assert.equal(e.scheduled.size, 0);
    e.set(valid());
    window.dispatch('edu-family-sync-changed');
    assert.equal(classes.has('print-allowed'), false);
  }
  window.dispatch('beforeprint');
  assert.ok(classes.has('print-allowed'));
  window.dispatch('pagehide');
  assert.equal(classes.has('print-allowed'), false);
});
test('PDF cleanup disposes the preview, its affordance and its pending work once', () => {
  const e = setup();
  e.surface.check();
  const original = URL.revokeObjectURL;
  const fallback = document.createElement('button');
  document.body.appendChild(fallback);
  const closed = [], revoked = [], cleaned = [];
  URL.revokeObjectURL = url => revoked.push(url);
  try {
    const release = e.surface.track({window:{close:() => closed.push('tab')}, url:'blob:test',
      element:e.surface.root(fallback), cleanup:() => cleaned.push('poll')});
    e.set({...valid(), status:'transient'});
    window.dispatch('edu-family-sync-changed');
    release();
    assert.deepEqual(closed, ['tab']);
    assert.deepEqual(revoked, ['blob:test']);
    assert.deepEqual(cleaned, ['poll']);
    assert.equal(fallback.parentNode, null);
  } finally { URL.revokeObjectURL = original; }
});
test('test_expiry_timers_scheduled', () => {
  window.EduFamilySync = {getToolIdentity:() => ({expires:110})};
  const e = setup(); e.surface.check(); assert.deepEqual([...e.scheduled.values()].map(x => x.delay).sort((a,b) => a-b), [10000, 40000]);
  delete window.EduFamilySync;
});
test('test_copy_paused_private_root_prevented', () => {
  const e = setup({...valid(), status:'transient'}), root = new Target(), child = new Target(); root.appendChild(child); e.surface.root(root);
  let blocked = false; document.dispatch('copy', {target:child, preventDefault() { blocked = true; }});
  assert.equal(root.dataset.privateRoot, 'test'); assert.equal(blocked, true);
});
test.after(() => __test.__resetForTest());
