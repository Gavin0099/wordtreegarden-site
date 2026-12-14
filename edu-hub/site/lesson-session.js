import {checkedLessonScope} from '/lesson-transfer.js';

export const returnKey = 'edu-lesson-return-v1';
export const draftKey = target => 'edu-lesson-draft-v1-' + target;
const keys = [returnKey, draftKey('worksheet'), draftKey('exam')];

export function readLessonState(key) {
  try {
    const stored = JSON.parse(sessionStorage.getItem(key));
    const scope = checkedLessonScope();
    if (scope && stored?.scope === scope.value) return stored.data;
    if (stored) sessionStorage.removeItem(key);
  } catch { /* Storage can be unavailable in a public tool. */ }
  return null;
}

export function writeLessonState(key, data, owner) {
  try {
    const scope = checkedLessonScope();
    if (!scope || scope.value !== owner) return;
    if (data === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify({scope:owner, data}));
  } catch { /* Editing remains available when browser storage is full. */ }
}

// Also discard the inactive tool's draft when a family changes in this tab.
Promise.resolve(window.EduFamilyLearning?.ready).then(() => {
  keys.forEach(readLessonState);
  window.addEventListener('edu-family-sync-changed', () => keys.forEach(readLessonState));
});
window.addEventListener('pageshow', event => {
  if (event.persisted) location.reload();
});
