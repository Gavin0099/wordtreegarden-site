'use strict';
// Match the lesson transfer ownership checks; an unsettled bridge is never guest.
window.ReadingLocalProgress = (() => {
  const prefix = 'edu-reading-local-v1:';
  let ready = !window.EduFamilyLearning?.ready;
  const listeners = new Set();
  const notify = () => listeners.forEach(fn => fn());
  Promise.resolve(window.EduFamilyLearning?.ready).then(() => { ready = true; notify(); }, () => { ready = true; notify(); });
  function scope() {
    try {
      if (!ready) return null;
      const selected = window.EduWeek?.readScope();
      if (!selected?.ok) return null;
      const bridge = window.EduFamilyLearning;
      const state = window.EduFamilySync?.getState?.();
      if (selected.value !== null) {
        const identity = bridge?.selection?.();
        if (!bridge?.active() || !state?.authenticated || !state.enabled || state.activeChild !== identity?.child ||
            selected.value !== JSON.stringify([identity.owner, identity.session, identity.family, identity.child])) return null;
        bridge.store.curriculumPreference();
        return encodeURIComponent(selected.value);
      }
      if (bridge?.active() || state?.enabled || state?.authenticated ||
          (bridge && state?.authenticated !== false) || (state?.configured && state.phase !== 'guest')) return null;
      if (sessionStorage.getItem('edu-family-scope-v1') !== null) return null;
      for (let i = 0; i < localStorage.length; i++) {
        if (/^sb-.*-auth-token$/.test(localStorage.key(i))) return null;
      }
      return 'guest';
    } catch (_) { return null; }
  }
  function read(slug) {
    const owner = scope();
    if (owner === null) return null;
    const raw = localStorage.getItem(prefix + owner + ':' + slug);
    return raw === null && owner === 'guest' ? localStorage.getItem(prefix + slug) : raw;
  }
  function write(slug, value) {
    const owner = scope();
    if (owner === null) throw Error('Reading scope unavailable');
    const key = prefix + owner + ':' + slug;
    if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value);
    if (owner === 'guest') localStorage.removeItem(prefix + slug);
  }
  for (const event of ['edu-family-sync-changed', 'edu-family-scope-change', 'storage', 'pageshow']) window.addEventListener(event, notify);
  return {scope, read, write, onChange: fn => listeners.add(fn)};
})();
