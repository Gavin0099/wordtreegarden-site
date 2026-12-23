(() => {
  const canonical = document.querySelector('link[rel="canonical"]');
  const main = document.querySelector('main');
  if (!canonical || !main) return;
  const url = new URL(canonical.href);
  const opensInDefaultBrowser = ['/tools/chinese-worksheet/', '/tools/chinese-exam/'].includes(url.pathname);
  if (opensInDefaultBrowser) url.searchParams.set('openExternalBrowser', '1');
  // GROW-E01 D2: attribute shared links (see edu-hub/utm-links.json). The page's
  // <link rel="canonical"> and og:url stay clean; only the shared copy carries UTM.
  const route = url.pathname === '/' ? 'home' : url.pathname === '/reading/' ? 'reading'
    : url.pathname === '/reading/library/' ? 'reading_library' : url.pathname.startsWith('/reading/') ? 'reading_article'
    : url.pathname.replace(/^\/(?:tools\/)?|\/$/g, '').replace(/-/g, '_');
  url.searchParams.set('utm_source', 'site_share');
  url.searchParams.set('utm_medium', 'share_button');
  url.searchParams.set('utm_campaign', 'share');
  url.searchParams.set('utm_content', route);
  const track = (outcome) => window.wtgTrack?.('share_click', {route, outcome});

  function mount(container, {label, getFragment} = {}) {
    // A practice link stays on the site that supplied this edition (Hub or Family).
    const shareUrl = getFragment ? new URL(url.pathname + url.search, location.origin) : new URL(url);
    const area = document.createElement('div');
    area.className = 'public-share';
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label || (location.pathname.startsWith('/reading/') ? '分享這篇文章' : '分享這個工具');
    const status = document.createElement('span');
    status.setAttribute('role', 'status');
    area.append(button, status);
    const manualLink = opensInDefaultBrowser || getFragment ? document.createElement('input') : null;
    if (manualLink) {
      manualLink.type = 'url';
      manualLink.value = shareUrl.href;
      manualLink.readOnly = true;
      manualLink.hidden = true;
      manualLink.setAttribute('aria-label', getFragment ? '練習連結' : 'LINE 分享連結');
      area.append(manualLink);
    }
    container.append(area);
    button.addEventListener('click', async () => {
      if (manualLink) manualLink.hidden = true;
      status.textContent = '';
      if (getFragment) {
        const {fragment, message} = getFragment();
        if (!fragment) { status.textContent = message; return; }
        shareUrl.hash = fragment;
        if (manualLink) manualLink.value = shareUrl.href;
      }
      try {
        if (navigator.share) {
          await navigator.share({title: document.title, url: shareUrl.href});
          track('native');
        } else {
          await navigator.clipboard.writeText(shareUrl.href);
          status.textContent = getFragment ? '已複製連結，請在電腦上開啟。' : '已複製連結，可貼到 LINE 分享';
          track('copied');
        }
      } catch (error) {
        if (error.name === 'AbortError') { track('cancelled'); return; }
        track('manual');
        if (manualLink) {
          status.textContent = getFragment ? '請複製下方連結，在電腦上開啟。' : '請複製下方連結再貼到 LINE。';
          manualLink.hidden = false;
          manualLink.focus();
          manualLink.select();
        } else {
          status.textContent = '無法自動複製，請複製瀏覽器網址分享。';
        }
      }
    });
  }

  const style = document.createElement('style');
  style.textContent = '.public-share{padding:1rem;display:flex;flex-wrap:wrap;gap:.7rem;align-items:center}.public-share button{cursor:pointer;padding:.6rem 1rem;border:1px solid #326b54;border-radius:.5rem;background:white;color:#245b49;font:inherit}.public-share input{flex:1 1 100%;min-width:0;font:inherit}@media print{.public-share{display:none!important}}';
  document.head.append(style);
  window.EduShare = {mount};
  mount(main);
})();
