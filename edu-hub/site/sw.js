const CACHE = 'wtg-public-__REVISION__';
const PUBLIC = __PRECACHE__;
const allowed = new Set(__ALLOWED__);
const safe = (response, path) => response.ok && response.type === 'basic' && !response.redirected &&
  new URL(response.url).origin === self.location.origin && new URL(response.url).pathname === path &&
  !/(?:private|no-store)/i.test(response.headers.get('Cache-Control') || '');
self.addEventListener('install', event => event.waitUntil ( (async () => {
  const cache = await caches.open(CACHE);
  for (const path of PUBLIC) {
    const response = await fetch(path, {credentials: 'omit', cache: 'no-store', redirect: 'error'});
    if (!safe(response, path)) throw new Error('Cannot cache public asset: ' + path);
    await cache.put(path, response);
  }
  await self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith('wtg-public-') && name !== CACHE) await caches.delete(name);
  await self.clients.claim();
})()));
self.addEventListener('message', event => {
  if (!event.data || event.data.type !== 'WTG_SW_UNREGISTER' || !event.source || !event.source.id) return;
  event.waitUntil((async () => {
    const client = await self.clients.get(event.source.id);
    if (!client || new URL(client.url).origin !== self.location.origin) return;
    for (const name of await caches.keys()) if (name.startsWith('wtg-public-')) await caches.delete(name);
    await self.registration.unregister();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || request.headers.has('authorization') || request.headers.has('proxy-authorization')) return;
  if (url.pathname === '/lesson-catalog.js') return;
  if (url.pathname !== '/account/family-bootstrap.js' && /^\/(?:account|workbench|english-trial|beta|api|teacher|photo)(?:\/|$)/i.test(url.pathname) || url.pathname === '/sync.html') return;
  if (!allowed.has(url.pathname)) return;
  const storyRetry = url.pathname === '/context-exam-lesson-stories.js' && /^\?retry=[1-9]\d*$/.test(url.search);
  const knownQuery = storyRetry || (url.pathname === '/zh-worksheet/index.html' && url.search === '?local=1') ||
    (url.pathname === '/zh-worksheet/embedded.html' && url.search === '?local=1') ||
    (url.pathname === '/zh-worksheet/script.js' && url.search === '?mode=public-manual') ||
    (url.pathname === '/zh-worksheet/embedded-script.js' && url.search === '?mode=public-manual') ||
    (url.pathname === '/zh-worksheet/worksheetHome.js' && url.search === '?mode=public-manual');
  if (url.search && !knownQuery) return;
  const cacheKey = storyRetry ? url.pathname : url.href;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(url.href, {credentials: 'omit', redirect: 'error'});
      if (safe(response, url.pathname)) await cache.put(cacheKey, response.clone());
      return response;
    } catch (error) {
      const cached = await cache.match(cacheKey) || (knownQuery && !storyRetry ? await cache.match(url.pathname) : null);
      if (cached) return cached;
      throw error;
    }
  })());
});
