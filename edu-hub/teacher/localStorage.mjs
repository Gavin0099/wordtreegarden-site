// Guest-only namespace. Original keys and signed-in family data remain untouched.
const prefix = () => {
  window.teacherRequireGuest();
  const family = window.teacherFamily;
  return family ? `wordtree.teacher.private.v1:${family.ownerId}:${family.sessionId}:${family.familyId}:${family.childId}:` : 'wordtree.teacher.guest.v1:';
};
const keys = () => { const p = prefix(); return Array.from({length: globalThis.localStorage.length}, (_, i) => globalThis.localStorage.key(i)).filter(k => k?.startsWith(p)); };
export const localStorage = {
  get length() { return keys().length; },
  key(index) { return keys()[index]?.slice(prefix().length) ?? null; },
  getItem(key) { return globalThis.localStorage.getItem(prefix() + key); },
  setItem(key, value) { return globalThis.localStorage.setItem(prefix() + key, value); },
  removeItem(key) { return globalThis.localStorage.removeItem(prefix() + key); }
};
