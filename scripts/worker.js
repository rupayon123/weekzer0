const scope = self.registration.scope;
const cachePrefix = 'weekzer0:' + scope + ':';
const cacheName = cachePrefix + version;
const index = new URL('./index.html', scope).href;
const assets = new Set(files.map(file => new URL(file, scope).href));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll([...assets].map(url => new Request(url, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(cachePrefix) && key !== cacheName)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
  const navigation = request.mode === 'navigate' && [scope, index].includes(request.url.split(/[?#]/, 1)[0]);
  const url = navigation ? index : request.url.split('#')[0];
  if (!navigation && !assets.has(url)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    // Keep the HTML, modules and school edition on the same build until the new worker installs.
    return (await cache.match(url)) ?? fetch(request);
  })());
});
