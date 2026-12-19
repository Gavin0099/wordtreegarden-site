/* Loaded only by the isolated family preview, before the ordinary page scripts. */
(() => {
  const selectionKey = "edu-family-scope-v1";
  const selection = () => {
    try { return JSON.parse(sessionStorage.getItem(selectionKey)); }
    catch { return null; }
  };
  function select(value) {
    if (value) sessionStorage.setItem(selectionKey, JSON.stringify(value));
    else sessionStorage.removeItem(selectionKey);
  }
  const bridge = { selection, select, active: () => Boolean(selection()), ready: null, store: null };
  window.EduFamilyLearning = bridge;
  bridge.ready = import("/account/family-sync.js").then(module => module.initialize(bridge)).catch(() => {
    // A private selection must never fall back to shared guest storage.
    window.dispatchEvent(new Event("edu-family-sync-changed"));
  });
})();
