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
  const bridge = {selection, select, active: () => Boolean(selection()), ready: null, store: null, readToolScope: null, loadPending: false, loadFailed: false};
  window.EduFamilyLearning = bridge;
  const notify = () => {
    window.dispatchEvent(new Event("edu-family-sync-changed"));
    window.dispatchEvent(new Event("edu-reading-changed"));
  };
  let timer;
  const tools = import("/lesson-transfer.js").then(({readToolScope}) => { bridge.readToolScope = readToolScope; });
  const loading = Promise.all([import("/account/family-sync.js"), tools])
    .then(([account]) => account.initialize(bridge))
    .then(() => {
      if (!bridge.loadPending) return;
      bridge.loadPending = false;
      notify();
    }, () => {
      bridge.loadPending = false;
      bridge.loadFailed = true;
      notify();
    });
  const timeout = new Promise(resolve => {
    timer = setTimeout(() => {
      bridge.loadPending = true;
      notify();
      resolve();
    }, 15000);
  });
  bridge.ready = Promise.race([loading, timeout]).finally(() => clearTimeout(timer));
})();
