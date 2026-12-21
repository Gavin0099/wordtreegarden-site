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
  const bridge = {selection, select, active: () => Boolean(selection()), ready: null, store: null, readToolScope: null, loadFailed: false};
  window.EduFamilyLearning = bridge;
  let timer;
  const tools = import("/lesson-transfer.js").then(({readToolScope}) => { bridge.readToolScope = readToolScope; });
  const loading = Promise.all([import("/account/family-sync.js"), tools]).then(([account]) => {
    if (!bridge.loadFailed) return account.initialize(bridge);
  });
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Error("Family modules timed out")), 15000);
  });
  bridge.ready = Promise.race([loading, timeout]).finally(() => clearTimeout(timer)).catch(() => {
    bridge.loadFailed = true;
    window.dispatchEvent(new Event("edu-family-sync-changed"));
  });
})();
