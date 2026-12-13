// Offline-Cache. App-Dateien: zuerst Netz (Updates kommen sofort an), offline aus dem Cache.
// KI-Modelle vom CDN: zuerst Cache (groß, ändern sich nicht).
const C = 'smolinv-2026-12-13T03:29'; // wird von build.py gesetzt
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(['./', 'index.html', 'manifest.json', 'icon-192.png', 'favicon-64.png', 'zxing.min.js'])).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = e.request.url; if (e.request.method !== 'GET') return;
  if (/googleapis\.com\/(drive|upload)|anthropic|openai|generativelanguage|accounts\.google/.test(u)) return;
  const put = res => { if (res.ok) { const cl = res.clone(); caches.open(C).then(c => c.put(e.request, cl)); } return res; };
  if (u.startsWith(self.location.origin)) {
    e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(put).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
  } else if (/jsdelivr|tfhub|kaggle|storage\.googleapis/.test(u)) {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(put)));
  }
});
