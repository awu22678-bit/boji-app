// sw.js - Service Worker (App Shell 离线缓存)
// 策略: 应用壳(HTML/CSS/JS) cache-first; API(/api/*) 永远走网络
const CACHE = 'boji-shell-v1';
const SHELL = [
  './',
  './index.html',
  './styles.css',
  './manifest.json',
  './js/app.js',
  './js/store.js',
  './js/ai.js',
  './js/utils.js',
  './js/icons.js',
  './js/views/diet.js',
  './js/views/train.js',
  './js/views/ai.js',
  './js/views/plan.js',
  './js/views/settings.js',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);

  // 1) API 永远走网络 (代理/直连都要实时)
  if (u.pathname.startsWith('/api/') || u.pathname.startsWith('/v1/')) return;

  // 2) 跨域 POST (deepseek / tavily 直连) 也走网络
  if (e.request.method !== 'GET') return;

  // 3) 其它 GET: cache-first, 失败 fallback 网络
  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) return cached;
      return fetch(e.request).then(resp => {
        // 只缓存同源 GET 200
        if (resp.ok && u.origin === self.location.origin) {
          const copy = resp.clone();
          caches.open(CACHE).then(c => c.put(e.request, copy));
        }
        return resp;
      }).catch(() => caches.match('./index.html'));
    })
  );
});