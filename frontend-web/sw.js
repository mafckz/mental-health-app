/**
 * Mental Health App — Service Worker (PWA)
 * Caches static assets for offline access & install-ability.
 */
const CACHE_NAME = 'mental-health-v2';
const STATIC_ASSETS = [
  '/app',
  '/app/',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];

// ─── Install: cache static assets ───
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch((err) => {
        console.warn('SW: cache addAll failed (some assets may be offline)', err);
      });
    })
  );
  self.skipWaiting();
});

// ─── Activate: clean old caches ───
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      );
    })
  );
  self.clients.claim();
});

// ─── Fetch: network-first for API, cache-first for static ───
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // API requests — network only (don't cache personal data)
  if (url.pathname.startsWith('/api/')) {
    return; // Let browser handle normally
  }

  // Static assets — cache-first
  event.respondWith(
    caches.match(event.request).then((cached) => {
      // Return cached, then update cache in background
      const fetchPromise = fetch(event.request).then((response) => {
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, clone);
          });
        }
        return response;
      }).catch(() => cached);

      return cached || fetchPromise;
    })
  );
});
