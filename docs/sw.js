const CACHE_NAME = 'unmatched-elo-v4.4.0-202701010222';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './js/icons.js',
  './js/i18n.js',
  './js/elo.js',
  './js/seed.js',
  './js/themes.js',
  './js/avatars.js',
  './js/draft.js',
  './js/fighter-art.js',
  './js/db.js',
  './js/chart.js',
  './js/ui/utils.js',
  './js/ui/timer-overlay.js',
  './js/ui/fight-intro.js',
  './js/ui/log-tab.js',
  './js/ui/draft-tab.js',
  './js/ui/rank-tab.js',
  './js/ui/stats-tab.js',
  './js/ui/history-tab.js',
  './js/ui/manage-tab.js',
  './js/app.js',
  './icons/icon-192.png',
  './icons/icon-512.png'
];
const OPTIONAL_ASSETS = [
  './fonts/Vazirmatn-VF.woff2',
  './img/fighters/f_achilles.webp',
  './img/fighters/f_blackbeard.webp',
  './img/fighters/f_bloody_mary.webp',
  './img/fighters/f_chupacabra.webp',
  './img/fighters/f_ciri.webp',
  './img/fighters/f_dracula.webp',
  './img/fighters/f_geralt.webp',
  './img/fighters/f_invisible_man.webp',
  './img/fighters/f_jekyll_hyde.webp',
  './img/fighters/f_leshen.webp',
  './img/fighters/f_loki.webp',
  './img/fighters/f_oda_nobunaga.webp',
  './img/fighters/f_pandora.webp',
  './img/fighters/f_sherlock.webp',
  './img/fighters/f_sun_wukong.webp',
  './img/fighters/f_tomoe_gozen.webp',
  './img/fighters/f_yennenga.webp'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(ASSETS);
      await Promise.allSettled(OPTIONAL_ASSETS.map((url) => cache.add(url)));
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.includes('/icons/') || url.pathname.includes('/fonts/') || url.pathname.includes('/img/')) {
    event.respondWith(
      caches.match(req).then((cached) =>
        cached || fetch(req).then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, clone));
          }
          return res;
        }).catch(() => new Response('Offline', { status: 503 }))
      )
    );
    return;
  }

  event.respondWith(
    fetch(req)
      .then((networkRes) => {
        if (networkRes && networkRes.ok) {
          const clone = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return networkRes;
      })
      .catch(() =>
        caches.match(req).then((cached) => {
          if (cached) return cached;
          if (req.mode === 'navigate') return caches.match('./index.html');
          return new Response('Offline', { status: 503, statusText: 'Offline' });
        })
      )
  );
});
