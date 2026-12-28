// Keeps the app itself available offline. The build fills in the version and the file list.
const CACHE = 'c14-app-__VERSION__';
const FILES = [/*FILES*/];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  // Old app versions go. Saved videos (c14-media) stay.
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('c14-app-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.endsWith('.mp4')) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    // ignoreVary: some servers send "Vary: Origin", which would hide the saved files from the page.
    const hit = await c.match(e.request, { ignoreSearch: true, ignoreVary: true });
    if (hit) return hit;
    try { return await fetch(e.request); } catch (err) {
      if (e.request.mode === 'navigate') return (await c.match('./', { ignoreVary: true })) ?? Response.error();
      throw err;
    }
  }));
});
