// Offline support for the published picker: pages from this site come from the network when possible and
// from the cache otherwise; weather and city search (Open-Meteo) always go to the network. Bottle photos come
// from Fragrantica's image server and are kept in their own cache after the first view, so they show offline.
const CACHE = 'perfume-picker-20261203-c6c4d18e';
const PHOTOS = 'perfume-photos-v1';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-midnight-180.png', './icon-midnight-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== PHOTOS).map(k => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.hostname === 'fimgs.net') {
    e.respondWith(caches.open(PHOTOS).then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(r => {
      if (r.ok || r.type === 'opaque') c.put(e.request, r.clone());
      return r;
    }))));
    return;
  }
  if (u.origin !== location.origin) return;
  // the page itself is always checked with the server (GitHub lets browsers reuse it for 10 minutes otherwise);
  // the server answers "not modified" when nothing changed, so this costs little
  const page = e.request.mode === 'navigate' || /\/(index\.html)?$|\.webmanifest$/.test(u.pathname);
  e.respondWith(
    (page ? fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }) : fetch(e.request))
      .then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; })
      .catch(() => caches.match(e.request).then(m => m || caches.match('./index.html')))
  );
});
