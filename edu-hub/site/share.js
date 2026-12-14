(() => {
  const canonical = document.querySelector('link[rel="canonical"]');
  const main = document.querySelector('main');
  if (!canonical || !main) return;
  const area = document.createElement('div');
  area.className = 'public-share';
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = location.pathname.startsWith('/reading/') ? '分享這篇文章' : '分享這個工具';
  const status = document.createElement('span');
  status.setAttribute('role', 'status');
  area.append(button, status);
  main.prepend(area);
  const style = document.createElement('style');
  style.textContent = '.public-share{padding:1rem;display:flex;flex-wrap:wrap;gap:.7rem;align-items:center}.public-share button{cursor:pointer;padding:.6rem 1rem;border:1px solid #326b54;border-radius:.5rem;background:white;color:#245b49;font:inherit}@media print{.public-share{display:none!important}}';
  document.head.append(style);
  button.addEventListener('click', async () => {
    const url = canonical.href;
    try {
      if (navigator.share) {
        await navigator.share({title: document.title, url});
      } else {
        await navigator.clipboard.writeText(url);
        status.textContent = '已複製連結，可貼到 LINE 分享';
      }
    } catch (error) {
      if (error.name !== 'AbortError') status.textContent = '無法自動複製，請複製瀏覽器網址分享。';
    }
  });
})();
