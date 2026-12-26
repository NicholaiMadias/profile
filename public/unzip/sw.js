// Open Doors Unzip: offline support for the installed app.
// Caches only this app's own files. Google sign-in and Drive requests
// are never cached or touched.
// The host serves the app at /unzip (no trailing slash), so every path is absolute.
const CACHE = 'open-doors-unzip-v3';
const SHELL = [
  '/unzip',
  '/unzip/styles.css',
  '/unzip/app.js',
  '/unzip/archive.js',
  '/unzip/drive.js',
  '/unzip/overwrite.js',
  '/unzip/config.js',
  '/unzip/icon.svg',
  '/unzip/manifest.webmanifest',
  '/unzip/vendor/zip/zip-core-external.min.js',
  '/unzip/vendor/zip/zip-web-worker.js',
  '/unzip/vendor/zip/zip-module.wasm',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('open-doors-unzip-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Network first so updates arrive straight away; the cache is the fallback.
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname !== '/unzip' && !url.pathname.startsWith('/unzip/')) return;
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok && response.type === 'basic' && !response.redirected) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request, { ignoreSearch: true }))
  );
});
