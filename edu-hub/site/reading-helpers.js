let loading;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = resolve;
    script.onerror = () => { script.remove(); reject(Error(`Unable to load ${src}`)); };
    document.head.append(script);
  });
}

export function loadReadingProgress() {
  if (typeof ReadingProgress !== 'undefined') return Promise.resolve();
  if (!loading) {
    loading = (async () => {
      // Reading pages and the Family dashboard already declare these in source order.
      if (document.readyState === 'loading' || document.readyState === 'interactive') {
        if (document.querySelector('script[defer][src="/reading-progress.js"]')) {
          await new Promise(resolve => window.addEventListener('load', resolve, {once:true}));
        }
      }
      if (typeof ReadingProgress !== 'undefined') return;
      if (typeof readingLessons === 'undefined') await loadScript('/reading-lessons.js');
      if (typeof readingLessons === 'undefined') throw Error('Reading lessons unavailable');
      await loadScript('/reading-progress.js');
      if (typeof ReadingProgress === 'undefined') throw Error('Reading progress unavailable');
    })().finally(() => { loading = null; });
  }
  return loading;
}
