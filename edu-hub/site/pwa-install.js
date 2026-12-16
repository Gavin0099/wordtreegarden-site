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
  const inApp = /Line\//i.test(ua) ? 'LINE' : /FBAN|FBAV|FB_IAB/i.test(ua) ? 'Facebook' : /Instagram/i.test(ua) ? 'Instagram' : null;
  if (inApp) {
    const main = document.querySelector('main');
    if (main && !document.querySelector('[data-inapp-browser-hint]')) {
      const card = document.createElement('section'); card.dataset.inappBrowserHint = '';
      card.style.cssText = 'margin:1rem auto;padding:1rem;border:1px solid #d8b25c;border-radius:12px;max-width:40rem;background:#fff8e8';
      const text = document.createElement('p');
      text.textContent = `你正在 ${inApp} 內建瀏覽器開啟。安裝與進度保存可能不完整，而且不同瀏覽器的訪客進度可能不互通。建議改用手機瀏覽器（Safari 或 Chrome）開啟這一頁。`;
      card.append(text);
      if (inApp === 'LINE') {
        const link = document.createElement('a');
        const url = new URL(location.href);
        url.searchParams.set('openExternalBrowser', '1');
        link.href = url.toString(); link.textContent = '用手機瀏覽器開啟'; link.rel = 'noopener';
        card.append(link);
      } else {
        const steps = document.createElement('p');
        steps.textContent = `手動開啟方式：點右上角「⋯」選單，選擇「在瀏覽器中開啟」；或先複製網址，再貼到 Safari 或 Chrome。`;
        card.append(steps);
        const copy = document.createElement('button'); copy.type = 'button'; copy.textContent = '複製這一頁網址';
        copy.onclick = async () => {
          try { await navigator.clipboard.writeText(location.href); copy.textContent = '已複製，貼到瀏覽器開啟'; }
          catch { copy.textContent = location.href; }
        };
        card.append(copy);
      }
      const close = document.createElement('button'); close.type = 'button'; close.textContent = '先繼續使用';
      close.style.marginLeft = '1rem'; close.onclick = () => card.remove(); card.append(close);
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
