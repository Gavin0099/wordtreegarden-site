/* Loaded only by the isolated family preview, before the ordinary page scripts. */
(() => {
  const selectionKey = "edu-family-scope-v1";
  const selection = () => {
    try { return JSON.parse(sessionStorage.getItem(selectionKey)); }
    catch { return null; }
  };
  function select(value) {
    const previous = selection();
    if (['owner', 'session', 'family', 'child'].some(key => previous?.[key] !== value?.[key])) {
      for (const key of ['edu-lesson-return-v1', 'edu-lesson-draft-v1-worksheet', 'edu-lesson-draft-v1-exam']) {
        sessionStorage.removeItem(key);
      }
    }
    if (value) sessionStorage.setItem(selectionKey, JSON.stringify(value));
    else sessionStorage.removeItem(selectionKey);
  }
  const bridge = { selection, select, active: () => Boolean(selection()), ready: null, store: null };
  window.EduFamilyLearning = bridge;
  if (location.pathname === "/resources/") {
    const status = () => {
      const link = document.querySelector('.unified-header a[href="/account/"]');
      const state = window.EduFamilySync?.getState();
      if (link && state?.configured) link.textContent = state.authenticated ? "帳號（已登入）" : "帳號（訪客）";
    };
    window.addEventListener("edu-family-sync-changed", status);
    window.addEventListener("DOMContentLoaded", status, {once:true});
  }
  bridge.ready = import("/account/family-sync.js").then(module => module.initialize(bridge)).catch(() => {
    // A private selection must never fall back to shared guest storage.
    window.dispatchEvent(new Event("edu-family-sync-changed"));
  });
})();
