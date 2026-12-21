import test from 'node:test';
import assert from 'node:assert/strict';

const storage = initial => {
  const values = new Map(Object.entries(initial));
  return {get length() { return values.size; }, key: i => [...values.keys()][i] ?? null,
    getItem: k => values.get(k) ?? null, setItem: (k, v) => values.set(k, String(v)),
    removeItem: k => values.delete(k), snapshot: () => [...values]};
};
let sequence = 0;
async function setup(kind = 'guest') {
  globalThis.sessionStorage = storage({untouched:'session'});
  globalThis.localStorage = storage({untouched:'local'});
  const env = {auth:{status:'guest'}, state:{authenticated:false, phase:'guest', enabled:false, pending:false}, selection:null};
  env.select = (child = 'A', owner = 'account', session = 'session') => {
    env.selection = {owner, session, family:'family', child, expires:Math.floor(Date.now() / 1000) + 600};
    sessionStorage.setItem('edu-family-scope-v1', JSON.stringify(env.selection));
    env.state = {authenticated:true, phase:'ready', enabled:true, pending:false};
    env.auth = {status:'valid', account:owner, session, expires:env.selection.expires, child:{family:'family', child}, pending:false};
  };
  env.local = () => {
    env.auth = {status:'valid', account:'account', session:'session', expires:Math.floor(Date.now() / 1000) + 600, child:null, pending:false};
    env.state = {authenticated:true, phase:'ready', enabled:false, pending:false};
  };
  globalThis.window = {
    EduWeek:{readScope() {
      const raw = sessionStorage.getItem('edu-family-scope-v1');
      if (!raw) return {ok:true, value:null};
      const s = JSON.parse(raw);
      if (!['owner','session','family','child'].every(k => typeof s[k] === 'string' && s[k]) || s.expires * 1000 <= Date.now()) return {ok:false, value:null};
      return {ok:true, value:JSON.stringify([s.owner,s.session,s.family,s.child])};
    }},
    EduFamilyLearning:{selection:() => env.selection, active:() => env.state.enabled},
    EduFamilySync:{getState:() => env.state, getToolIdentity:() => env.auth},
  };
  if (kind === 'local') env.local();
  if (kind === 'child') env.select();
  env.guard = await import(`../edu-hub/site/lesson-transfer.js?tool-scope-test=${sequence++}`);
  return env;
}
const localValid = {status:'valid', identityKey:'signed-in-local:account', bindingKey:'["account","session"]'};
const childValid = {status:'valid', identityKey:'child:["account","family","A"]', bindingKey:'["account","session","family","A"]'};
test('test_guest_valid', async () => {
  const {guard:g} = await setup();
  assert.deepEqual(g.readToolScope(), {status:'valid', identityKey:'guest', bindingKey:'guest'});
  assert.equal(g.toolScopeKey(), 'guest');
  assert.deepEqual(g.checkToolScope(g.captureToolScope()), {status:'valid', identityKey:'guest', bindingKey:'guest'});
});
test('test_signed_in_local_valid', async () => {
  const {guard:g} = await setup('local');
  assert.deepEqual(g.readToolScope(), localValid);
  assert.equal(g.toolScopeKey(), 'signed-in-local:account');
  assert.deepEqual(g.captureToolScope(), {identityKey:localValid.identityKey, bindingKey:localValid.bindingKey, epoch:0});
});
test('test_local_token_expired_invalid', async () => {
  const e = await setup('local'); e.auth.expires = 1;
  assert.deepEqual(e.guard.readToolScope(), {status:'invalid', reason:'expired'});
  assert.equal(e.guard.captureToolScope(), null); assert.equal(e.guard.toolScopeKey(), null);
});
test('test_refreshing_transient', async () => {
  const e = await setup('local'), token = e.guard.captureToolScope();
  e.auth = {...e.auth, status:'refreshing', session:'new-session'};
  assert.deepEqual(e.guard.readToolScope(), {status:'transient', reason:'refreshing', identityKey:localValid.identityKey, bindingKey:'["account","new-session"]'});
  assert.deepEqual(e.guard.checkToolScope(token), {status:'invalid', reason:'changed'});
  assert.equal(e.guard.captureToolScope(), null); assert.equal(e.guard.toolScopeKey(), null);
});
test('test_child_valid', async () => {
  const {guard:g} = await setup('child');
  assert.deepEqual(g.readToolScope(), childValid);
  assert.deepEqual(g.checkToolScope(g.captureToolScope()), childValid);
});
test('test_same_child_pending_transient', async () => {
  const e = await setup('child'), token = e.guard.captureToolScope(); e.auth.pending = true;
  assert.deepEqual(e.guard.readToolScope(), {...childValid, status:'transient', reason:'syncing'});
  assert.deepEqual(e.guard.checkToolScope(token), {status:'transient', reason:'syncing'});
});
test('test_selection_expired_within_grace_transient', async () => {
  const e = await setup('child'); e.selection.expires = Math.floor(Date.now() / 1000) - 5;
  sessionStorage.setItem('edu-family-scope-v1', JSON.stringify(e.selection));
  assert.deepEqual(e.guard.readToolScope(), {...childValid, status:'transient', reason:'selection-refresh'});
});
test('test_selection_expired_beyond_grace_invalid', async () => {
  const e = await setup('child'); e.selection.expires = 1;
  sessionStorage.setItem('edu-family-scope-v1', JSON.stringify(e.selection));
  assert.deepEqual(e.guard.readToolScope(), {status:'invalid', reason:'expired'});
});
test('test_switch_child_invalid', async () => {
  const e = await setup('child'), token = e.guard.captureToolScope(); e.select('B');
  assert.deepEqual(e.guard.checkToolScope(token), {status:'invalid', reason:'changed'});
});
test('test_switch_account_invalid', async () => {
  const e = await setup('child'), token = e.guard.captureToolScope(); e.select('A', 'other');
  assert.deepEqual(e.guard.checkToolScope(token), {status:'invalid', reason:'changed'});
});
test('test_a_b_a_old_token_invalid', async () => {
  const e = await setup('child'), token = e.guard.captureToolScope(); e.select('B');
  assert.deepEqual(e.guard.readToolScope(), {status:'valid', identityKey:'child:["account","family","B"]', bindingKey:'["account","session","family","B"]'});
  e.select('A'); assert.deepEqual(e.guard.checkToolScope(token), {status:'invalid', reason:'changed'});
});
test('test_legacy_getstate_mapping_conservative', async () => {
  const e = await setup('local'); delete window.EduFamilySync.getToolIdentity;
  assert.deepEqual(e.guard.readToolScope(), {status:'invalid', reason:'unverified'});
  assert.equal(e.guard.checkedLessonScope(), null);
  assert.equal(e.guard.captureToolScope(), null);
  window.EduFamilyLearning.loadFailed = true;
  assert.deepEqual(e.guard.readToolScope(), {status:'invalid', reason:'denied'});
  window.EduFamilyLearning.loadFailed = false;
  for (const state of [{phase:'loading', pending:true}, {}, {authenticated:false, phase:'guest', pending:true}]) {
    e.state = state; assert.deepEqual(e.guard.readToolScope(), {status:'invalid', reason:'unverified'});
  }
  // A signed-in session that silently lapsed keeps phase "ready": expired, never guest.
  e.state = {authenticated:false, phase:'ready', enabled:false, pending:false};
  assert.deepEqual(e.guard.readToolScope(), {status:'invalid', reason:'expired'});
  e.state = {authenticated:false, phase:'guest', enabled:false, pending:false};
  assert.deepEqual(e.guard.readToolScope(), {status:'valid', identityKey:'guest', bindingKey:'guest'});
  localStorage.setItem('write-practice-auth:project', 'cached');
  assert.deepEqual(e.guard.readToolScope(), {status:'invalid', reason:'unverified'});
});
test('test_guard_storage_unchanged', async () => {
  const e = await setup('child'), before = [sessionStorage.snapshot(), localStorage.snapshot()];
  const token = e.guard.captureToolScope(); e.guard.readToolScope(); e.guard.toolScopeKey(); e.guard.checkToolScope(token);
  e.auth.pending = true; e.guard.readToolScope(); e.guard.checkToolScope(token); e.guard.captureToolScope();
  e.auth = {status:'signed-out'}; e.guard.readToolScope(); e.guard.checkToolScope(token);
  assert.deepEqual([sessionStorage.snapshot(), localStorage.snapshot()], before);
});
test('test_logout_preserves_legacy_local_partitions', async () => {
  const e = await setup();
  const previous = JSON.stringify(['signed-in-local', 'old-uuid']);
  sessionStorage.setItem('edu-signed-in-local-scope-v1', previous);
  sessionStorage.setItem('edu-context-exam-draft-v1:' + previous, 'draft');
  const keys = ['edu-context-exam-saved-v1:', 'edu-retest-bank-v1:'].map(prefix => prefix + 'signed-in-local:' + previous);
  for (const key of keys) localStorage.setItem(key, 'unsynced');
  e.guard.checkedLessonScope();
  for (const key of keys) assert.equal(localStorage.getItem(key), 'unsynced');
  assert.equal(sessionStorage.getItem('edu-context-exam-draft-v1:' + previous), null);
});
test('test_public_hub_without_family_bridge_guest_valid', async () => {
  const env = await setup();
  delete window.EduFamilyLearning; delete window.EduFamilySync;
  assert.deepEqual(env.guard.readToolScope(), {status:'valid', identityKey:'guest', bindingKey:'guest'});
  sessionStorage.setItem('edu-family-scope-v1', JSON.stringify({owner:'o', session:'s', family:'f', child:'c', expires:Math.floor(Date.now() / 1000) + 600}));
  assert.deepEqual(env.guard.readToolScope(), {status:'invalid', reason:'unverified'});
});
test('test_family_build_before_account_init_transient', async () => {
  const env = await setup();
  delete window.EduFamilySync;
  assert.deepEqual(env.guard.readToolScope(), {status:'transient', reason:'initializing'});
  assert.equal(env.guard.captureToolScope(), null);
});
test('test_signed_in_local_partition_bound_to_account', async () => {
  const e = await setup('local');
  const old = JSON.stringify(['signed-in-local', 'uuid']);
  sessionStorage.setItem('edu-signed-in-local-scope-v1', old);
  const key = 'edu-context-exam-saved-v1:signed-in-local:' + old;
  localStorage.setItem(key, 'saved');
  assert.equal(e.guard.checkedLessonScope().value, JSON.stringify(['signed-in-local', 'account']));
  e.auth.account = 'other';
  assert.equal(e.guard.checkedLessonScope().value, JSON.stringify(['signed-in-local', 'other']));
  assert.equal(localStorage.getItem(key), 'saved');
});
test('test_child_refresh_grace_with_expired_selection_transient', async () => {
  const e = await setup('child'), token = e.guard.captureToolScope();
  e.selection.expires = 1;
  sessionStorage.setItem('edu-family-scope-v1', JSON.stringify(e.selection));
  e.auth.status = 'refreshing';
  assert.equal(e.guard.checkToolScope(token).status, 'transient');
  e.selection.expires = Math.floor(Date.now() / 1000) + 600;
  sessionStorage.setItem('edu-family-scope-v1', JSON.stringify(e.selection));
  e.auth.status = 'valid';
  assert.equal(e.guard.checkToolScope(token).status, 'valid');
});
test('test_family_phase_unavailable_invalid', async () => {
  const e = await setup('child');
  for (const phase of ['unavailable', 'disabled']) {
    e.state.phase = phase;
    assert.deepEqual(e.guard.readToolScope(), {status:'invalid', reason:'denied'});
  }
});
test('test_family_phase_conflict_transient', async () => {
  const e = await setup('child');
  for (const phase of ['conflict', 'loading']) {
    e.state.phase = phase;
    assert.equal(e.guard.readToolScope().status, 'transient');
  }
});
test('test_session_switch_back_old_token_stays_invalid', async () => {
  const e = await setup('child'), token = e.guard.captureToolScope();
  e.select('A', 'account', 'second');
  assert.equal(e.guard.readToolScope().status, 'valid');
  e.select('A', 'account', 'session');
  assert.equal(e.guard.checkToolScope(token).status, 'invalid');
});

test('test_transfer_binding_and_legacy_guest_only', async () => {
  const e = await setup('child');
  e.state.activeChild = 'A';
  window.EduFamilyLearning.store = {curriculumPreference() {}};
  globalThis.location = {pathname:'/tools/chinese-exam/'};
  const key = 'edu-lesson-tool-transfer-v1';
  const payload = {version:1, target:'exam', scope:JSON.stringify(['account','session','family','A']),
    createdAt:Date.now(), text:'中文', kind:'writing'};
  const consume = async value => { sessionStorage.setItem(key, JSON.stringify(value)); return e.guard.consumeLessonForTool('exam'); };
  const binding = e.guard.scopedPayloadBinding();
  assert.equal((await consume({...payload, ...binding, bindingKey:'wrong'})).reason, 'scope_mismatch');
  assert.equal((await consume(payload)).reason, 'scope_mismatch');
  assert.equal((await consume({...payload, ...binding})).ok, true);
  e.selection = null; e.auth = {status:'guest'}; e.state = {authenticated:false, phase:'guest', enabled:false, pending:false};
  sessionStorage.removeItem('edu-family-scope-v1');
  assert.equal((await consume({...payload, scope:null})).ok, true);
});
