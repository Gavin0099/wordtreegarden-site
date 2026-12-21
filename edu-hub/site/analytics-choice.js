// LAUNCH-L02: privacy-page switch for site analytics on this browser.
// Unticking stores `wtg-analytics-optout = 1`; ga4.js reads only that key and then
// never loads Google Analytics on this browser. Nothing here is sent anywhere.
(() => {
  'use strict';
  const KEY = 'wtg-analytics-optout';
  const box = document.getElementById('analytics-choice');
  const status = document.getElementById('analytics-choice-status');
  if (!box || !status) return;
  let store = null;
  try { store = window.localStorage; store.getItem(KEY); } catch (_) { store = null; }
  let browserBlocks = true;
  try { browserBlocks = navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true; } catch (_) {}
  const say = (text) => { status.textContent = text; };
  const render = () => {
    if (browserBlocks) {
      box.checked = false; box.disabled = true;
      return say('這個瀏覽器已開啟「不要追蹤」或 Global Privacy Control，網站不會統計，不需要另外設定。');
    }
    if (!store) {
      box.disabled = true;
      return say('這個瀏覽器無法儲存選擇（例如部分無痕模式）。可改用 Google 提供的 Analytics 停用外掛程式。');
    }
    let off = false;
    try { off = store.getItem(KEY) === '1'; } catch (_) {
      box.checked = false; box.disabled = true;
      return say('目前無法讀取瀏覽器儲存設定，網站不會在此頁載入 Google Analytics。');
    }
    box.checked = !off; box.disabled = false;
    say(off ? '已停止：這台瀏覽器不會再載入 Google Analytics。' : '目前會統計這台瀏覽器的網站使用情況（內容如上方說明）。');
  };
  box.addEventListener('change', () => {
    if (!store) return render();
    try {
      if (box.checked) store.removeItem(KEY);
      else store.setItem(KEY, '1');
    } catch (_) {
      if (box.checked) {
        box.checked = false;
        say('無法更新瀏覽器儲存設定，請稍後再試。');
      } else {
        dispatchEvent(new CustomEvent('wtg:analytics-optout'));
        say('本頁已暫停統計，但無法在瀏覽器保存設定；其他已開啟的分頁仍可能繼續統計。');
      }
      return;
    }
    if (box.checked) {
      render();
      say('已恢復統計，下次開啟頁面時生效。');
    } else {
      dispatchEvent(new CustomEvent('wtg:analytics-optout'));
      render();
    }
  });
  window.addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) render(); });
  render();
})();
