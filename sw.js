const CACHE_NAME = 'titration-pwa-v5';
const urlsToCache = [
  './',
  './index.html',
  './style.css',
  './chem.js',
  './js/state.js',
  './js/session.js',
  './js/ui.js',
  './js/reagents.js',
  './js/simulator.js',
  './js/engine.js',
  './js/unit-converter.js',
  './js/calculation.js',
  './js/curve-plot.js',
  './js/reagent-maker.js',
  './js/tour.js',
  './js/scicalc.js',
  './js/pwa.js',
  './js/main.js',
  './manifest.json',
  './icon-192x192.png',
  './icon-512x512.png'
];

// Install the Service Worker and cache files
self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(urlsToCache))
  );
});

// Intercept network requests and return cached files if available
self.addEventListener('fetch', event => {
  event.respondWith(
    caches.match(event.request)
      .then(response => response || fetch(event.request))
  );
});

// Update the service worker and remove old caches
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.filter(name => name !== CACHE_NAME)
          .map(name => caches.delete(name))
      );
    }).then(() => self.clients.claim())
  );
});
