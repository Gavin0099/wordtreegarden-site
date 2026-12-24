(() => {
  const secure = location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname);
  if (secure && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) return;
  // PWA-RC-05A: LINE/Facebook/Instagram in-app browsers cannot install the PWA
  // and keep storage separate from the system browser, so guest progress may
  // not carry over. Show a transfer hint instead of the install card.
  // Facebook/Instagram have no reliable external-browser handoff from a web
  // page, so show manual steps plus copy-URL fallback instead of a same-URL
  // link that would falsely imply a transfer.
  const printStyle = document.createElement('style');
  printStyle.textContent = '@media print { [data-pwa-install], [data-inapp-browser-hint], [data-inapp-print-hint] { display: none !important; } }';
  document.head.append(printStyle);
  const ua = navigator.userAgent || '';
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const inApp = /(?:^|[\s;])Line\//i.test(ua) ? 'LINE' : /Instagram/i.test(ua) ? 'Instagram' : /FBAN|FBAV|FB_IAB/i.test(ua) ? 'Facebook' : null;
  if (inApp) {
    const browserGuide = (printButton) => {
      const card = document.createElement('section');
      card.setAttribute('aria-label', printButton ? '列印與 PDF 提示' : '瀏覽器提示');
      card.style.cssText = 'margin:.5rem auto;padding:.75rem;max-width:40rem;border:1px solid #d8b25c;border-radius:12px;background:#fff8e8';
      const text = document.createElement('p');
      text.style.margin = '0 0 .5rem';
      text.textContent = printButton && inApp !== 'LINE'
        ? `${inApp} 內建瀏覽器不能列印或儲存 PDF。請點畫面角落的「⋯」選單，選「在瀏覽器中開啟」，或複製網址貼到 Safari 或 Chrome。切換後請重新選課或貼上內容。`
        : printButton
        ? '請用 Safari 或 Chrome 重新開啟工具後列印或儲存 PDF。若仍停在 LINE，請從 LINE 選單開啟外部瀏覽器，或複製網址。切換後請重新選課或貼上內容。'
        : `你正在使用 ${inApp} 內建瀏覽器。不同瀏覽器的訪客進度可能不互通。可在選單選「在瀏覽器中開啟」，或複製網址貼到 Safari 或 Chrome。`;
      card.append(text);
      const actions = document.createElement('div');
      actions.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:.5rem';
      const actionStyle = 'display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;min-height:44px;padding:.5rem .75rem;border:1px solid #28513c;border-radius:8px;background:#28513c;color:#fff;font:inherit;text-decoration:none;cursor:pointer';
      const url = new URL(location.href);
      const alreadyTried = url.searchParams.has('openExternalBrowser');
      if (printButton) {
        const keys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'];
        const values = keys.map(key => url.searchParams.getAll(key));
        const valid = values.every((items, i) => items.length === 0 || (items.length === 1 &&
          (i === 2 ? /^(?:20\d{4}_[a-z0-9_]{1,30}|share|teacher_share|worksheet_footer|app_link)$/ : /^[a-z][a-z0-9_]{0,39}$/).test(items[0])));
        url.search = '';
        url.hash = '';
        if (valid) keys.forEach((key, i) => { if (values[i].length) url.searchParams.set(key, values[i][0]); });
      }
      const copyUrl = url.href;
      if (inApp === 'LINE' && !alreadyTried) {
        if (printButton) url.search = '?openExternalBrowser=1' + (url.search ? '&' + url.search.slice(1) : '');
        else url.searchParams.set('openExternalBrowser', '1');
        const link = document.createElement('a');
        link.style.cssText = actionStyle; link.href = url.href; link.rel = 'noopener'; link.textContent = '嘗試外部開啟';
        actions.append(link);
      }
      const copy = document.createElement('button'); copy.type = 'button'; copy.style.cssText = actionStyle; copy.textContent = '複製網址';
      const field = document.createElement('input'); field.type = 'text'; field.readOnly = true; field.hidden = true; field.value = copyUrl;
      field.setAttribute('aria-label', '目前頁面網址');
      field.style.cssText = 'width:100%;box-sizing:border-box;margin-top:.5rem';
      field.onclick = () => field.select();
      copy.onclick = async () => {
        try { await navigator.clipboard.writeText(field.value); copy.textContent = '已複製'; }
        catch { field.hidden = false; field.focus(); field.select(); copy.textContent = '請手動複製'; }
      };
      const close = document.createElement('button'); close.type = 'button'; close.style.cssText = actionStyle;
      close.textContent = printButton ? '關閉' : '繼續使用';
      close.onclick = () => { card.remove(); printButton?.focus(); };
      actions.append(copy, close); card.append(actions, field);
      return card;
    };
    const main = document.querySelector('main');
    if (main && !document.querySelector('[data-inapp-browser-hint]')) {
      const card = browserGuide();
      card.dataset.inappBrowserHint = '';
      main.prepend(card);
    }
    const showPrintGuide = button => {
      const actions = button?.closest('[data-line-output-actions]');
      if (!actions) return;
      const previous = actions.nextElementSibling;
      const card = browserGuide(button);
      card.dataset.inappPrintHint = '';
      card.tabIndex = -1;
      if (previous?.hasAttribute('data-inapp-print-hint')) previous.replaceWith(card);
      else actions.after(card);
      card.focus();
    };
    try {
      if (ios && typeof navigator.share === 'function' && typeof navigator.canShare === 'function' &&
          navigator.canShare({files: [new File(['%PDF-1.4'], 'test.pdf', {type: 'application/pdf'})]})) {
        window.wtgPdfShare = {guide: showPrintGuide};
      }
    } catch (_) {}
    if (inApp !== 'LINE' || ios) {
      // Handle both export actions before invoking APIs that in-app browsers block or silently ignore.
      document.addEventListener('click', event => {
        const button = event.target.closest?.('button[data-line-output]:enabled');
        const actions = button?.closest('[data-line-output-actions]');
        if (!actions) return;
        if (window.wtgPdfShare && (button.id === 'zh-print' || button.id === 'zh-download')) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        showPrintGuide(button);
      }, true);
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
    event.preventDefault(); show('安裝到主畫面，離線也能開工具。', async () => { await event.prompt(); const choice = await event.userChoice; window.wtgTrack?.('pwa_install', {outcome: choice.outcome === 'accepted' ? 'accepted' : 'dismissed'}); if (choice.outcome === 'dismissed') { try { localStorage.setItem('pwa-install-dismissed', '1'); } catch {} } document.querySelector('[data-pwa-install]')?.remove(); });
  });
  addEventListener('appinstalled', () => window.wtgTrack?.('pwa_install', {outcome: 'installed'}));
  if (ios) {
    show('安裝到主畫面：點底部「分享」→「加入主畫面」。');
  }
})();
