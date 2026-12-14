// Only intercept this game's files. The manifest is injected at build time.
const files = ["index.html","game-9b0143dfc9.js","dorm-47557d04b3.webp","campus-c4d48472c1.webp","past-8b33a4c4b9.webp","city-1cb68f18b8.webp","machine-9c3721ca3a.webp","game.webmanifest","hourglass-192.png","hourglass-512.png"];
const base = self.registration.scope;
const prefix = 'behind-' + new URL(base).pathname + '-';
const current = prefix + 'a563ea4cf4';
// Static hosts can redirect /index.html to the directory URL. A redirected
// response cannot satisfy a navigation when the browser is offline.
const index = new URL('index.html', base).href;
const urls = files.map((file) => new URL(file === 'index.html' ? './' : file, base).href);
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const store = await caches.open(current);
      await store.addAll(
        urls.map(
          (url) =>
            new Request(url, {
              cache: /-[0-9a-f]{10}\./.test(url) ? 'force-cache' : 'reload',
            }),
        ),
      );
      await self.skipWaiting();
    })(),
  );
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const old = (await caches.keys()).filter((k) => k.startsWith(prefix) && k !== current);
      await Promise.all(old.map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  url.search = '';
  url.hash = '';
  const key = url.href === index ? base : url.href;
  if (!urls.includes(key)) return;
  // Each cached shell references the assets installed in the same transaction.
  event.respondWith(
    (async () => {
      const store = await caches.open(current);
      return (await store.match(key)) || fetch(request);
    })(),
  );
});
