/* ============================================================
   Service Worker — نظام الياسر
   الاستراتيجية: Cache-First لكل الأصول (يعمل offline للأبد)
   ============================================================ */

const CACHE_NAME = 'alyasser-v2-1';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './vendor/xlsx.full.min.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/favicon.svg'
];

/* ------- التثبيت: خزّن كل الأصول الأساسية ------- */
self.addEventListener('install', (event) => {
  console.log('[الياسر SW] Installing...');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

/* ------- التنشيط: احذف الكاشات القديمة ------- */
self.addEventListener('activate', (event) => {
  console.log('[الياسر SW] Activating...');
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

/* ------- الجلب: Cache-First مع fallback للشبكة ------- */
self.addEventListener('fetch', (event) => {
  // تجاهل الطلبات غير GET (POST, PUT...)
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      // إذا كان في الكاش، أعده فورًا
      if (cached) return cached;

      // وإلا، اجلبه من الشبكة وخزّنه
      return fetch(event.request)
        .then((response) => {
          // خزّن الاستجابات الناجحة فقط
          if (!response || response.status !== 200 || response.type === 'opaque') {
            return response;
          }
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone);
          });
          return response;
        })
        .catch(() => {
          // فشل الشبكة ولا يوجد في الكاش
          // إذا كان الطلب لصفحة HTML، أعد index.html
          if (event.request.headers.get('accept')?.includes('text/html')) {
            return caches.match('./index.html');
          }
        });
    })
  );
});

/* ------- رسالة من الصفحة (للتحديث الإجباري) ------- */
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
