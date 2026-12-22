import {checkedLessonScope, readToolScope} from '/lesson-transfer.js';

export const returnKey = 'edu-lesson-return-v1';
export const draftKey = target => 'edu-lesson-draft-v1-' + target;
export const contextDraftKey = 'edu-context-exam-draft-v1';
export const worksheetSettingsKey = 'edu-worksheet-settings-v1';
const keys = [returnKey, draftKey('worksheet'), draftKey('exam'), worksheetSettingsKey, contextDraftKey];

function readScoped(key, scope) {
  try {
    const storageKey = scope?.mode === 'signed-in-local' ? key + ':' + scope.value : key;
    const raw = sessionStorage.getItem(storageKey);
    if (raw === null) return null;
    let stored;
    try { stored = JSON.parse(raw); } catch { /* Remove malformed records below. */ }
    if (scope?.ok && stored?.scope === scope.value && Object.hasOwn(stored, 'data')) return stored.data;
    // A temporarily unverifiable account must not erase the guest's draft.
    if (scope || stored?.scope !== null) sessionStorage.removeItem(storageKey);
  } catch { /* Storage can be unavailable in a public tool. */ }
  return null;
}

export function readLessonState(key) {
  const scope = checkedLessonScope();
  return scope ? readScoped(key, scope) : null;
}

export function writeLessonState(key, data, owner) {
  try {
    const scope = checkedLessonScope();
    if (!scope || scope.value !== owner) {
      if (scope) readScoped(key, scope); // Preserve any newer record owned by the current child.
      return;
    }
    const storageKey = scope.mode === 'signed-in-local' ? key + ':' + scope.value : key;
    if (data === null) sessionStorage.removeItem(storageKey);
    else sessionStorage.setItem(storageKey, JSON.stringify({scope:owner, data}));
  } catch { /* Editing remains available when browser storage is full. */ }
}

export function onLessonScopeCheck(handler) {
  for (const event of ['edu-family-sync-changed', 'edu-family-scope-change', 'storage', 'pageshow']) {
    window.addEventListener(event, handler);
  }
}

export function clearGuestLessonState() {
  if (checkedLessonScope()?.value !== null) return;
  for (const key of keys) {
    try {
      const record = JSON.parse(sessionStorage.getItem(key));
      if (record?.scope === null) sessionStorage.removeItem(key);
    } catch { /* Storage can be unavailable. */ }
  }
}

// Before the bridge finishes reopening this tab, discard mismatched selections
// without treating a matching child's pending authentication as a logout.
let ready = !window.EduFamilyLearning?.ready;
function prune() {
  if (!ready) return;
  const bridge = window.EduFamilyLearning;
  const scope = checkedLessonScope();
  if (!scope && (bridge?.loadPending || bridge?.loadFailed)) return;
  if (!scope && readToolScope().status === 'transient') return;
  const raw = window.EduWeek?.readScope();
  if (!scope && raw?.ok && raw.value === null) return;
  for (const key of keys) readScoped(key, scope);
}
onLessonScopeCheck(prune);
prune();
function bridgeSettled() {
  ready = true;
  prune();
}
Promise.resolve(window.EduFamilyLearning?.ready).then(bridgeSettled, bridgeSettled);
window.addEventListener('pageshow', event => {
  if (event.persisted) location.reload();
});
