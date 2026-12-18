// GlowUp service worker: uygulama dosyalarını önbelleğe alır, push bildirimlerini gösterir
const CACHE = 'glowup-v40';
const ASSETS = [
  './', './index.html', './manifest.webmanifest', './css/app.css',
  './js/app.js', './js/config.js', './js/store.js', './js/model.js', './js/util.js', './js/i18n.js', './js/ui.js', './js/icons.js',
  './js/sections.js', './js/importer.js', './js/social.js', './js/fx.js', './js/logo.js', './js/sample.js', './js/push.js', './js/auth.js',
  './js/views/today.js', './js/views/routines.js', './js/views/workout.js', './js/views/active.js',
  './js/views/progress.js', './js/views/profile.js', './js/views/welcome.js', './js/views/move.js', './js/views/video.js', './js/views/faceyoga.js', './js/views/friends.js', './js/views/crop.js',
  './icons/icon-192.png', './icons/badge.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

// Önce ağ, olmazsa önbellek (uygulama dosyaları için)
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/rehber/')) return; // rehber ve videolari onbellege girmesin
  // no-cache: her açılışta sunucuya sorar (değişmediyse 304, hızlı); güncellemeler hemen görünür
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, { cache: 'no-cache' }) : new Request(e.request, { cache: 'no-cache' });
  e.respondWith(
    fetch(req)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('./index.html')))
  );
});

self.addEventListener('push', (e) => {
  let data = {};
  try { data = e.data.json(); } catch { data = { title: 'GlowUp', body: e.data?.text() || '' }; }
  e.waitUntil(
    self.registration.showNotification(data.title || 'GlowUp ✨', {
      body: data.body || '',
      icon: 'icons/icon-192.png',
      badge: 'icons/badge.png',
      tag: data.tag,
      data: { url: data.url || './#/today' },
    })
  );
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const target = new URL(e.notification.data?.url || './#/today', self.registration.scope).href;
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (c.url.startsWith(self.registration.scope)) {
          c.postMessage({ type: 'open', url: target });
          return c.focus();
        }
      }
      return self.clients.openWindow(target);
    })
  );
});
