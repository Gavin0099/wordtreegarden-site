'use strict';
// Match the lesson transfer ownership checks; an unsettled bridge is never guest.
window.ReadingLocalProgress = (() => {
  let ready = !window.EduFamilyLearning?.ready;
  const listeners = new Set();
  const notify = () => listeners.forEach(fn => fn());
  Promise.resolve(window.EduFamilyLearning?.ready).then(() => { ready = true; notify(); }, () => { ready = true; notify(); });
  function binding() {
    try {
      if (!ready) return null;
      const selected = window.EduWeek?.readScope();
      if (!selected?.ok) return null;
      const bridge = window.EduFamilyLearning;
      if (bridge?.loadPending || bridge?.loadFailed)
        return bridge.readToolScope?.().identityKey === 'guest' ? 'guest' : null;
      const sync = window.EduFamilySync;
      const state = sync?.getState?.();
      if (selected.value !== null) {
        const identity = bridge?.selection?.();
        if (!bridge?.active() || !state?.authenticated || !state.enabled || state.activeChild !== identity?.child ||
            selected.value !== JSON.stringify([identity.owner, identity.session, identity.family, identity.child])) return null;
        return encodeURIComponent(selected.value);
      }
      if (bridge?.active() || state?.enabled || state?.authenticated ||
          (bridge && state?.authenticated !== false) || (state?.configured && state.phase !== 'guest')) return null;
      if (sync?.getToolIdentity && sync.getToolIdentity().status !== 'guest') return null;
      if (sessionStorage.getItem('edu-family-scope-v1') !== null) return null;
      for (let i = 0; i < localStorage.length; i++) {
        if (/^sb-.*-auth-token$/.test(localStorage.key(i))) return null;
      }
      return 'guest';
    } catch (_) { return null; }
  }
  function scope() {
    const owner = binding();
    try {
      if (owner !== null && owner !== 'guest') window.EduFamilyLearning.store.curriculumPreference();
      return owner;
    } catch (_) { return null; }
  }
  function read(slug) {
    const owner = scope();
    if (owner === null) return null;
    const key = ReadingProgress.storageKey(slug);
    return owner === 'guest' ? ReadingProgress.readGuestVersioned(key) :
      localStorage.getItem(ReadingProgress.localKey(key, owner));
  }
  function write(slug, value) {
    const owner = scope();
    if (owner !== 'guest') throw Error('Guest reading scope unavailable');
    const storageKey = ReadingProgress.storageKey(slug);
    const key = ReadingProgress.localKey(storageKey, owner);
    if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value);
    localStorage.removeItem(ReadingProgress.localKey(storageKey));
  }
  for (const event of ['edu-family-sync-changed', 'edu-family-scope-change', 'storage', 'pageshow']) window.addEventListener(event, notify);
  return {binding, scope, read, write, onChange: fn => listeners.add(fn)};
})();
