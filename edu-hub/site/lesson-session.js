import {checkedLessonScope} from '/lesson-transfer.js';

export const returnKey = 'edu-lesson-return-v1';
export const draftKey = target => 'edu-lesson-draft-v1-' + target;
export const worksheetSettingsKey = 'edu-worksheet-settings-v1';
const keys = [returnKey, draftKey('worksheet'), draftKey('exam'), worksheetSettingsKey];

function readScoped(key, scope) {
  try {
    const raw = sessionStorage.getItem(key);
    if (raw === null) return null;
    let stored;
    try { stored = JSON.parse(raw); } catch { /* Remove malformed records below. */ }
    if (scope?.ok && stored?.scope === scope.value && Object.hasOwn(stored, 'data')) return stored.data;
    sessionStorage.removeItem(key);
  } catch { /* Storage can be unavailable in a public tool. */ }
  return null;
}

export function readLessonState(key) {
  return readScoped(key, checkedLessonScope());
}

export function writeLessonState(key, data, owner) {
  try {
    const scope = checkedLessonScope();
    if (!scope || scope.value !== owner) {
      readScoped(key, scope); // Preserve any newer record owned by the current child.
      return;
    }
    if (data === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify({scope:owner, data}));
  } catch { /* Editing remains available when browser storage is full. */ }
}

export function onLessonScopeCheck(handler) {
  for (const event of ['edu-family-sync-changed', 'edu-family-scope-change', 'storage', 'pageshow']) {
    window.addEventListener(event, handler);
  }
}

// Before the bridge finishes reopening this tab, discard mismatched selections
// without treating a matching child's pending authentication as a logout.
let ready = !window.EduFamilyLearning?.ready;
function prune() {
  const scope = ready ? checkedLessonScope() : window.EduWeek?.readScope();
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
