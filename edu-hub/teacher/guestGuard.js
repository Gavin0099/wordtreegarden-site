// This surface is guest-only. Never inspect or migrate authentication contents.
(() => {
  const root = document.documentElement;
  let locked = false;
  function unsafe() {
    try {
      if (sessionStorage.getItem('edu-family-scope-v1') !== null) return true;
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k === 'write_practice_key' || k?.startsWith('write-practice-auth:')) return true;
      }
      return false;
    } catch (_) { return true; }
  }
  function lock() { locked = true; root.dataset.guestLocked = 'true'; }
  window.teacherEntryFailed = () => {
    lock();
    const message = document.getElementById('guestGuard');
    if (!message) return;
    message.replaceChildren(document.createTextNode('無法確認目前家庭或載入詞庫，資料已鎖定。請回帳號頁確認連線與孩子後重試。 '));
    const link = document.createElement('a');
    link.href = '/account/'; link.textContent = '前往帳號'; message.append(link);
  };
  window.teacherRequireGuest = () => {
    if (window.teacherFamily) {
      try { window.teacherFamily.assert(); return; } catch (_) { lock(); throw Error('家庭或孩子已變更，請重新開啟。'); }
    }
    if (locked || unsafe()) { lock(); throw Error('訪客詞庫已鎖定：請先離開登入家庭並重新開啟。'); }
  };
  window.teacherEnableFamily = family => {
    family.assert();
    window.teacherFamily = family;
    locked = false;
    delete root.dataset.guestLocked;
  };
  if (unsafe()) lock();
  function check() { try { window.teacherRequireGuest(); } catch (_) { lock(); } }
  addEventListener('storage', check);
  addEventListener('focus', check);
  addEventListener('pageshow', check);
  setInterval(check, 500);
})();
