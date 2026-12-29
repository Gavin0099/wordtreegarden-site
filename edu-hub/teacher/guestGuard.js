// This surface is guest-only. Never inspect or migrate authentication contents.
(() => {
  const root = document.documentElement;
  let locked = false;
  let reason = null;
  let rendered = null;
  function unsafe() {
    try {
      if (sessionStorage.getItem('edu-family-scope-v1') !== null) return 'marker';
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k === 'write_practice_key' || k?.startsWith('write-practice-auth:')) return 'marker';
      }
      return null;
    } catch (_) { return 'storage'; }
  }
  function render() {
    const message = document.getElementById('guestGuard');
    if (!message || !reason || rendered === reason) return;
    const texts = {
      marker: ['登入家庭帳號時，不能使用班級詞庫。', '這裡的詞庫、考卷與錯題只存在這個瀏覽器，不會同步到家庭帳號。資料沒有刪除。', '要使用時，請先到帳號頁登出，再重新開啟這一頁。',
        // An abandoned Google sign-in leaves a marker while the account page shows no sign-out button.
        '如果帳號頁顯示還沒登入，表示上次登入沒有完成；請先登入一次，再登出。'],
      storage: ['這個瀏覽器不允許網站儲存資料，無法開啟班級詞庫。請允許本站儲存資料，再重新開啟這一頁。'],
      failure: ['班級詞庫沒有載入成功，已先鎖定，避免蓋掉原有資料。請重新整理這一頁。']
    };
    const nodes = texts[reason].map(text => { const p = document.createElement('p'); p.textContent = text; return p; });
    if (reason === 'marker') {
      const account = document.createElement('a'); account.href = '/account/'; account.textContent = '前往帳號頁'; nodes.push(account, document.createTextNode(' '));
    }
    const back = document.createElement('a'); back.href = '/workbench/'; back.textContent = '回練習桌'; nodes.push(back);
    message.replaceChildren(...nodes);
    rendered = reason;
  }
  function lock(why) { locked = true; root.dataset.guestLocked = 'true'; if (why) reason = why; render(); }
  window.teacherEntryFailed = () => { lock(unsafe() || reason || 'failure'); };
  window.teacherRequireGuest = () => {
    if (window.teacherFamily) {
      try { window.teacherFamily.assert(); return; } catch (_) { lock('failure'); throw Error('家庭或孩子已變更，請重新開啟。'); }
    }
    const current = unsafe();
    if (locked || current) { lock(current || reason || 'failure'); throw Error('訪客詞庫已鎖定：請先離開登入家庭並重新開啟。'); }
  };
  window.teacherEnableFamily = family => {
    family.assert();
    window.teacherFamily = family;
    locked = false;
    reason = null;
    delete root.dataset.guestLocked;
  };
  const initial = unsafe();
  if (initial) lock(initial);
  function check() { try { window.teacherRequireGuest(); } catch (_) { lock(); } }
  document.addEventListener('DOMContentLoaded', render);
  addEventListener('storage', check);
  addEventListener('focus', check);
  addEventListener('pageshow', check);
  setInterval(check, 500);
})();
