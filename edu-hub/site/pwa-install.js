(() => {
  const secure = location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname);
  if (secure && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) return;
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
