(() => {
  const secure = location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname);
  if (secure && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) return;
  // PWA-RC-05A: LINE/Facebook/Instagram in-app browsers cannot install the PWA
  // and keep storage separate from the system browser, so guest progress may
  // not carry over. Show a transfer hint instead of the install card.
  // LINE: ?openExternalBrowser=1 is a candidate pending real-device checks.
  // Facebook/Instagram have no reliable external-browser handoff from a web
  // page, so show manual steps plus copy-URL fallback instead of a same-URL
  // link that would falsely imply a transfer.
  const ua = navigator.userAgent || '';
  const inApp = /(?:^|[\s;])Line\//i.test(ua) ? 'LINE' : /Instagram/i.test(ua) ? 'Instagram' : /FBAN|FBAV|FB_IAB/i.test(ua) ? 'Facebook' : null;
  if (inApp) {
    const main = document.querySelector('main');
    if (main && !document.querySelector('[data-inapp-browser-hint]')) {
      const card = document.createElement('section');
      card.dataset.inappBrowserHint = '';
      card.setAttribute('aria-label', '瀏覽器提示');
      card.style.cssText = 'margin:.5rem auto;padding:.75rem;max-width:40rem;border:1px solid #d8b25c;border-radius:12px;background:#fff8e8';
      const text = document.createElement('p');
      text.style.margin = '0 0 .5rem';
      text.textContent = `你正在使用 ${inApp} 內建瀏覽器。不同瀏覽器的訪客進度可能不互通。可在選單選「在瀏覽器中開啟」，或複製網址貼到 Safari 或 Chrome。`;
      card.append(text);
      const actions = document.createElement('div');
      actions.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:.5rem';
        const actionStyle = 'display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;min-height:44px;padding:.5rem .75rem;border:1px solid #28513c;border-radius:8px;background:#28513c;color:#fff;font:inherit;text-decoration:none;cursor:pointer';
      const url = new URL(location.href);
      if (inApp === 'LINE' && !url.searchParams.has('openExternalBrowser')) {
        url.searchParams.set('openExternalBrowser', '1');
        const link = document.createElement('a');
        link.style.cssText = actionStyle; link.href = url.href; link.rel = 'noopener'; link.textContent = '嘗試外部開啟';
        actions.append(link);
      }
      const copy = document.createElement('button'); copy.type = 'button'; copy.style.cssText = actionStyle; copy.textContent = '複製網址';
      const field = document.createElement('input'); field.type = 'text'; field.readOnly = true; field.hidden = true; field.value = location.href;
      field.setAttribute('aria-label', '目前頁面網址');
      field.style.cssText = 'width:100%;box-sizing:border-box;margin-top:.5rem';
      field.onclick = () => field.select();
      copy.onclick = async () => {
        try { await navigator.clipboard.writeText(field.value); copy.textContent = '已複製'; }
        catch { field.hidden = false; field.focus(); field.select(); copy.textContent = '請手動複製'; }
      };
      const close = document.createElement('button'); close.type = 'button'; close.style.cssText = actionStyle; close.textContent = '繼續使用'; close.onclick = () => card.remove();
      actions.append(copy, close); card.append(actions, field);
      main.prepend(card);
    }
    return;
  }
  const dismissed = () => { try { return localStorage.getItem('pwa-install-dismissed') === '1'; } catch { return false; } };
  const show = (message, action) => {
    if (dismissed() || document.querySelector('[data-pwa-install]')) return;
    const main = document.querySelector('main'); if (!main) return;
    const card = document.createElement('section'); card.dataset.pwaInstall = '';
    card.style.cssText = 'margin:2rem auto;padding:1rem;border:1px solid #a9bfb3;border-radius:12px;max-width:40rem';
    const text = document.createElement('p'); text.textContent = message; card.append(text);
    if (action) { const button = document.createElement('button'); button.type = 'button'; button.textContent = '安裝到主畫面'; button.onclick = action; card.append(button); }
    const close = document.createElement('button'); close.type = 'button'; close.textContent = '關閉'; close.style.marginLeft = '1rem';
    close.onclick = () => { try { localStorage.setItem('pwa-install-dismissed', '1'); } catch {} card.remove(); };
    card.append(close); main.append(card);
  };
  addEventListener('beforeinstallprompt', event => {
    event.preventDefault(); show('安裝到主畫面，離線也能開工具。', async () => { await event.prompt(); const choice = await event.userChoice; if (choice.outcome === 'dismissed') { try { localStorage.setItem('pwa-install-dismissed', '1'); } catch {} } document.querySelector('[data-pwa-install]')?.remove(); });
  });
  if (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
    show('安裝到主畫面：點底部「分享」→「加入主畫面」。');
  }
})();
