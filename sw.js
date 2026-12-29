// Service Worker para Ezequiel Service - Panel PWA
const CACHE_NAME = 'ezequiel-panel-v1';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  // Ignorar inmediatamente peticiones que NO sean del mismo origen (CDNs como cdnjs, Firebase, Google Maps, etc.)
  if (new URL(event.request.url).origin !== self.location.origin) {
    return;
  }

  // Network-first para cumplir con los requisitos de instalabilidad de Chrome / Android
  event.respondWith(
    fetch(event.request).catch(() => {
      return caches.match(event.request);
    })
  );
});
