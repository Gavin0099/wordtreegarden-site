const KEY = 'edu-lesson-tool-transfer-v1';
const USED = 'edu-lesson-transfer-consumed-v2';
const LOCAL_SCOPE = 'edu-signed-in-local-scope-v1';
const bridges = new WeakMap();
export const localPracticeNote = '目前為已登入本機練習模式；若要同步孩子紀錄，請至帳號頁啟用家庭同步並選擇孩子。';
const TTL = 5 * 60 * 1000;
const ROUTES = {worksheet: '/tools/chinese-worksheet/', exam: '/tools/chinese-exam/'};
const kinds = ['writing', 'recognition', 'both', 'extension'];
const word = value => typeof value === 'string' && /^\p{Script=Han}{2,6}$/u.test(value);
const id = value => typeof value === 'string' && Boolean(value.trim());
const reject = reason => ({ok: false, reason});

function hasAuthStorage() {
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if ((/^sb-.*-auth-token$/.test(key) || /^write-practice-auth:.+$/.test(key)) && localStorage.getItem(key)) return true;
  }
  return false;
}

// Tool guards never mutate persisted data. A captured binding remains invalid
// after any observed invalid state or transition, even if it later returns.
let toolEpoch = 0, lastToolIdentity = null, lastToolBinding = null;
// Account bundles without getToolIdentity() expose only getState(). Map it to the
// same shape conservatively: no refresh state, and an unauthenticated "ready"
// phase (a signed-in session that silently lapsed) is expired, never guest.
function legacyToolIdentity(state, bridge) {
  if (!state) return {status:'invalid', reason:'unverified'};
  const picked = bridge?.selection?.();
  const selection = picked && typeof picked.child === 'string' && picked.child ? picked : null;
  const child = selection && state.activeChild === selection.child ? {family:selection.family, child:selection.child} : null;
  const pending = Boolean(state.pending);
  if (state.authenticated) {
    // Selection expiry is already enforced by EduWeek.readScope(); getState() exposes no token expiry.
    if (selection) return {status:'valid', account:selection.owner, session:selection.session, expires:Number.MAX_SAFE_INTEGER, child, pending};
    // A getState-only bridge exposes no account or session ID without a verified child.
    return {status:'invalid', reason:'unverified'};
  }
  if (pending) return selection ? {status:'refreshing', account:selection.owner, session:selection.session, child, pending} : {status:'invalid', reason:'unverified'};
  if (state.authenticated !== false) return {status:'invalid', reason:'unverified'};
  if (selection || state.enabled || bridge?.active() || state.phase === 'ready' || sessionStorage.getItem(LOCAL_SCOPE))
    return {status:'invalid', reason:'expired'};
  if (hasAuthStorage()) return {status:'invalid', reason:'unverified'};
  return {status:'guest'};
}
function storedLessonScope() {
  if (window.EduWeek?.readScope) return window.EduWeek.readScope();
  const raw = sessionStorage.getItem('edu-family-scope-v1');
  if (raw === null) return {ok:true, value:null};
  const {owner, session, family, child, expires} = JSON.parse(raw) ?? {};
  const identity = [owner, session, family, child];
  if (!identity.every(id) || !Number.isFinite(expires) || expires * 1000 <= Date.now()) return {ok:false, value:null};
  return {ok:true, value:JSON.stringify(identity)};
}
function inspectToolScope() {
  try {
    const scope = storedLessonScope();
    const bridge = window.EduFamilyLearning;
    const sync = window.EduFamilySync;
    const state = sync?.getState?.();
    const auth = typeof sync?.getToolIdentity === 'function' ? sync.getToolIdentity() : legacyToolIdentity(state, bridge);
    if (bridge?.loadPending || bridge?.loadFailed) {
      return scope?.ok && scope.value === null && state?.authenticated !== true &&
        !hasAuthStorage() && !sessionStorage.getItem(LOCAL_SCOPE) &&
        !bridge.active() && (!lastToolIdentity || lastToolIdentity === 'guest')
        ? {status:'valid', identityKey:'guest', bindingKey:'guest'} : {status:'invalid', reason:'denied'};
    }
    if (['unavailable', 'disabled'].includes(state?.phase)) return {status:'invalid', reason:'denied'};
    if ((bridge && !sync) || auth?.status === 'initializing') return {status:'transient', reason:'initializing'};
    if (!scope?.ok) {
      if (!['refreshing', 'valid'].includes(auth?.status)) return {status:'invalid', reason:'expired'};
      const selection = JSON.parse(sessionStorage.getItem('edu-family-scope-v1') || 'null');
      const picked = bridge?.selection?.();
      if (auth.status === 'valid' && (!Number.isFinite(auth.expires) || auth.expires * 1000 <= Date.now() ||
          !Number.isFinite(selection?.expires) || selection.expires * 1000 > Date.now() ||
          // A selection that is not refreshed within the grace window is expired, not pending.
          Date.now() >= selection.expires * 1000 + 30000)) return {status:'invalid', reason:'expired'};
      if (!selection || ![selection.owner, selection.session, selection.family, selection.child, auth.account, auth.session].every(id) ||
          selection.owner !== auth.account || selection.session !== auth.session || auth.child?.family !== selection.family || auth.child?.child !== selection.child ||
          !picked || ['owner','session','family','child'].some(key => picked[key] !== selection[key])) return {status:'invalid', reason:'mismatch'};
      return {status:'transient', reason:auth.status === 'valid' ? 'selection-refresh' : 'refreshing', identityKey:'child:' + JSON.stringify([selection.owner, selection.family, selection.child]), bindingKey:JSON.stringify([auth.account, auth.session, selection.family, selection.child])};
    }
    // The public hub build ships no family bootstrap: no bridge means no accounts exist here.
    if (!bridge) return scope.value === null && !sync ? {status:'valid', identityKey:'guest', bindingKey:'guest'} : {status:'invalid', reason:'unverified'};
    if (auth?.status === 'signed-out') return {status:'invalid', reason:'signed-out'};
    if (auth?.status === 'invalid') return {status:'invalid', reason:['expired', 'mismatch', 'unverified'].includes(auth.reason) ? auth.reason : 'unverified'};
    if (auth?.status === 'guest') {
      if (scope.value !== null || state?.enabled || bridge?.active() || sessionStorage.getItem(LOCAL_SCOPE))
        return {status:'invalid', reason:'mismatch'};
      return {status:'valid', identityKey:'guest', bindingKey:'guest'};
    }
    if (!['valid', 'refreshing'].includes(auth?.status) || !id(auth.account) || !id(auth.session))
      return {status:'invalid', reason:'unverified'};
    if (auth.status === 'valid' && (!Number.isFinite(auth.expires) || auth.expires * 1000 <= Date.now()))
      return {status:'invalid', reason:'expired'};
    let identityKey, bindingKey;
    if (scope.value !== null) {
      const selection = bridge?.selection?.();
      if (!selection || ![selection.owner, selection.session, selection.family, selection.child].every(id) ||
          scope.value !== JSON.stringify([selection.owner, selection.session, selection.family, selection.child]) ||
          selection.owner !== auth.account || auth.child?.family !== selection.family || auth.child?.child !== selection.child ||
          selection.session !== auth.session)
        return {status:'invalid', reason:'mismatch'};
      identityKey = 'child:' + JSON.stringify([selection.owner, selection.family, selection.child]);
      bindingKey = JSON.stringify([auth.account, auth.session, selection.family, selection.child]);
      if (auth.status === 'valid' && !auth.pending && (!state?.enabled || !bridge?.active()))
        return {status:'invalid', reason:'unverified'};
    } else {
      if (auth.child || state?.enabled || bridge?.active()) return {status:'invalid', reason:'mismatch'};
      identityKey = 'signed-in-local:' + auth.account;
      bindingKey = JSON.stringify([auth.account, auth.session]);
    }
    if (auth.status === 'refreshing' || auth.pending || ['conflict', 'loading'].includes(state?.phase))
      return {status:'transient', reason:auth.status === 'refreshing' ? 'refreshing' : 'syncing', identityKey, bindingKey};
    return {status:'valid', identityKey, bindingKey};
  } catch { return {status:'invalid', reason:'unverified'}; }
}
export function readToolScope() {
  const current = inspectToolScope();
  if (current.status === 'invalid') {
    if (lastToolIdentity !== null) toolEpoch++;
    lastToolIdentity = null;
    lastToolBinding = null;
  } else if (current.identityKey != null) {
    if (lastToolIdentity !== null && lastToolIdentity !== current.identityKey) toolEpoch++;
    else if (current.bindingKey != null && lastToolBinding !== null && lastToolBinding !== current.bindingKey) toolEpoch++;
    lastToolIdentity = current.identityKey;
    if (current.bindingKey != null) lastToolBinding = current.bindingKey;
  }
  return current;
}
export function toolScopeKey() {
  const current = readToolScope();
  return current.status === 'valid' ? current.identityKey : null;
}
export function captureToolScope() {
  const current = readToolScope();
  if (current.status !== 'valid') return null;
  return {identityKey:current.identityKey, bindingKey:current.bindingKey, epoch:toolEpoch};
}
export function scopedPayloadBinding() {
  const token = captureToolScope();
  return token ? {identityKey:token.identityKey, bindingKey:token.bindingKey} : null;
}
export function checkToolScope(token) {
  const current = readToolScope();
  if (current.status === 'invalid') return current;
  if (!token || token.epoch !== toolEpoch || token.identityKey !== current.identityKey)
    return {status:'invalid', reason:'changed'};
  if (token.bindingKey !== current.bindingKey) return {status:'invalid', reason:'changed'};
  if (current.status === 'transient') return {status:'transient', reason:current.reason};
  return current;
}

export function checkedLessonScope() {
  try {
    const scope = storedLessonScope();
    const bridge = window.EduFamilyLearning;
    if (bridge?.ready && !bridges.has(bridge)) {
      bridges.set(bridge, false);
      Promise.resolve(bridge.ready).then(() => bridges.set(bridge, true), () => bridges.set(bridge, false));
    }
    const state = window.EduFamilySync?.getState?.();
    const tool = readToolScope();
    if (bridge?.loadPending || bridge?.loadFailed) return tool.status === 'valid' ? scope : null;
    if (tool.status === 'transient') return null;
    if ((state?.authenticated === false && !state.pending && state.phase !== 'loading') || state?.enabled || bridge?.active() || (scope?.ok && scope.value !== null)) {
      const previous = sessionStorage.getItem(LOCAL_SCOPE);
      if (previous) {
        for (const key of ['edu-lesson-return-v1', 'edu-lesson-draft-v1-worksheet', 'edu-lesson-draft-v1-exam', 'edu-worksheet-settings-v1', 'edu-context-exam-draft-v1'])
          sessionStorage.removeItem(key + ':' + previous);
      }
      sessionStorage.removeItem(LOCAL_SCOPE);
    }
    if (!scope?.ok || tool.status !== 'valid') return null;
    if (scope.value !== null) {
      if (['unavailable', 'disabled', 'conflict', 'loading'].includes(state?.phase)) return null;
      const identity = bridge?.selection?.();
      if (!bridge?.active() || !state?.authenticated || !state.enabled || state.activeChild !== identity?.child ||
          scope.value !== JSON.stringify([identity.owner, identity.session, identity.family, identity.child])) return null;
      bridge.store.curriculumPreference(); // The store verifies ownership of the active session.
    } else {
      if (state?.authenticated === true && !state.enabled && !bridge?.active() && state.phase === 'ready') {
        if (bridge?.ready && !bridges.get(bridge)) return null;
        const identity = window.EduFamilySync?.getToolIdentity?.();
        if (identity?.status !== 'valid' || !id(identity.account)) return null;
        const value = JSON.stringify(['signed-in-local', identity.account]);
        return {ok:true, value, mode:'signed-in-local'};
      }
      if (bridge?.active() || state?.enabled || state?.authenticated ||
          (bridge && state?.authenticated !== false) || (state?.configured && state.phase !== 'guest')) return null;
      try {
        if (hasAuthStorage()) return null;
      } catch {
        // Public tools without a Family bridge can still use built-in lessons.
        if (bridge || window.EduFamilySync) return null;
      }
    }
    return scope;
  } catch { return null; }
}
function validText(text, kind) {
  if (!kinds.includes(kind) || typeof text !== 'string' || [...text].length > 4000) return false;
  return kind === 'extension' ? text.split('\n').every(word) : /^\p{Script=Han}+$/u.test(text);
}

// Copy only contract fields. The picker also supplies page-local callbacks to its callers.
export function normalizeLessonSelection(value) {
  if (!value || typeof value !== 'object') return null;
  const {publisher, grade, semester, catalogId, editionId, lessons, sourceType, contentKind, text} = value;
  const academicYear = value.academicYear ?? value.year;
  const extensions = value.extensions ?? [];
  if (!id(publisher) || !Number.isInteger(academicYear) || academicYear < 1 ||
      !Number.isInteger(grade) || grade < 1 || grade > 6 || ![1, 2].includes(semester) ||
      !id(catalogId) || !id(editionId) || !['textbook', 'original-practice', 'user-imported'].includes(sourceType) ||
      !Array.isArray(lessons) || !lessons.length ||
      lessons.some(l => !Number.isInteger(l?.number) || l.number < 1 || typeof l.title !== 'string') ||
      new Set(lessons.map(l => l.number)).size !== lessons.length ||
      !Array.isArray(extensions) || !extensions.every(word) || new Set(extensions).size !== extensions.length ||
      !validText(text, contentKind) || (contentKind === 'extension' && text !== extensions.join('\n'))) return null;
  const imported = editionId.startsWith('import:') || editionId.startsWith('own:');
  if (imported && sourceType !== 'user-imported') return null;
  if (!imported && academicYear === 114 && semester === 2 &&
      (value.original || value.practice || catalogId === 'garden-114-2-v1' || editionId.includes('garden-114-2-v1')) &&
      sourceType !== 'original-practice') return null;
  return {publisher, academicYear, grade, semester, catalogId, editionId, sourceType, contentKind,
    lessons: lessons.map(({number, title}) => ({number, title})), extensions: [...extensions], text};
}

export async function sendLessonToTool(selection, target, current = () => true) {
  const token = captureToolScope();
  const before = checkedLessonScope();
  await window.EduFamilyLearning?.ready;
  const scope = checkedLessonScope();
  if (!scope || !before || before.value !== scope.value || checkToolScope(token).status !== 'valid') return reject('scope_mismatch');
  if (!Object.hasOwn(ROUTES, target)) return reject('target_mismatch');
  const normalized = normalizeLessonSelection(selection);
  if (!normalized || !current()) return reject('invalid');
  try {
    const transferId = crypto.randomUUID();
    sessionStorage.setItem(KEY, JSON.stringify({version: 2, transferId, target, scope: before.value, identityKey: token.identityKey, bindingKey: token.bindingKey,
      createdAt: Date.now(), selection: normalized}));
    location.assign(ROUTES[target]);
    return {ok: true, transferId};
  } catch { return reject('invalid'); }
}

function recentTransfers() {
  const now = Date.now();
  return JSON.parse(sessionStorage.getItem(USED) ?? '[]').filter(entry => entry[1] + TTL >= now);
}

export async function consumeLessonForTool(target, {defer = false} = {}) {
  let raw;
  const discard = () => {
    if (sessionStorage.getItem(KEY) === raw) sessionStorage.removeItem(KEY);
  };
  const fail = reason => {
    discard();
    return reject(reason);
  };
  try {
    checkedLessonScope(); // Observe readiness even when no transfer exists.
    await window.EduFamilyLearning?.ready;
    raw = sessionStorage.getItem(KEY);
    if (raw === null) return reject('empty');
    let value;
    try { value = JSON.parse(raw); } catch { return fail('invalid'); }
    if (!value || ![1, 2].includes(value.version) || !Number.isFinite(value.createdAt) ||
        !(value.scope === null || id(value.scope))) return fail('invalid');
    if (!Object.hasOwn(ROUTES, target) || location.pathname !== ROUTES[target] || value.target !== target)
      return fail('target_mismatch');
    const age = Date.now() - value.createdAt;
    if (age < 0) return fail('invalid');
    if (age > TTL) return fail('expired');
    const rawBefore = storedLessonScope();
    const bridge = window.EduFamilyLearning;
    if ((bridge?.loadPending || bridge?.loadFailed) && !checkedLessonScope()) {
      if (typeof value.identityKey === 'string' && value.identityKey.startsWith('signed-in-local:') &&
          rawBefore?.ok && rawBefore.value === null) return reject('unavailable');
      return rawBefore?.ok && rawBefore.value === value.scope ? reject('unavailable') : fail('scope_mismatch');
    }
    const token = captureToolScope();
    const scope = checkedLessonScope();
    if (!rawBefore?.ok || !scope || !token || checkToolScope(token).status !== 'valid' ||
        (token.identityKey === 'guest' ? ((value.identityKey !== undefined && value.identityKey !== 'guest') || (value.bindingKey !== undefined && value.bindingKey !== 'guest')) :
          (value.identityKey !== token.identityKey || value.bindingKey !== token.bindingKey)) || value.scope !== scope.value ||
        (scope.mode === 'signed-in-local' ? rawBefore.value !== null : value.scope !== rawBefore.value)) return fail('scope_mismatch');
    let transfer;
    if (value.version === 1) {
      if (!validText(value.text, value.kind)) return fail('invalid');
      transfer = {ok: true, version: 1, scope: scope.value, token, selection: null, text: value.text, kind: value.kind,
        message: '舊版教材只帶入文字，請重新選擇課次。'};
    } else {
      const selection = normalizeLessonSelection(value.selection);
      if (!id(value.transferId) || !selection) return fail('invalid');
      if (recentTransfers().some(entry => entry[0] === value.transferId)) return fail('replayed');
      transfer = {ok: true, version: 2, transferId: value.transferId, scope: scope.value, token, selection,
        text: selection.text, kind: selection.contentKind, original: selection.sourceType === 'original-practice'};
    }
    const watch = defer ? new AbortController() : null;
    function current() {
      if (sessionStorage.getItem(KEY) !== raw) {
        watch?.abort();
        return false;
      }
      const authorization = checkToolScope(token);
      if (authorization.status === 'invalid' || Date.now() - value.createdAt > TTL) {
        discard();
        watch?.abort();
        return false;
      }
      return authorization.status === 'valid' && checkedLessonScope()?.value === scope.value;
    }
    function complete() {
      if (!current()) return false;
      if (value.version === 2) {
        const recent = recentTransfers();
        recent.push([value.transferId, value.createdAt]);
        sessionStorage.setItem(USED, JSON.stringify(recent));
      }
      discard();
      watch?.abort();
      return true;
    }
    // Keep rechecking the binding even if the editor cancels or waits for a draft decision.
    if (watch) for (const event of ['edu-family-sync-changed', 'edu-family-scope-change', 'storage', 'pageshow'])
      window.addEventListener(event, current, {signal:watch.signal});
    if (!window.EduWeek?.readScope) return reject('unavailable');
    if (defer) return {...transfer, current, complete};
    return complete() ? transfer : reject('scope_mismatch');
  } catch { return reject('unavailable'); }
}
