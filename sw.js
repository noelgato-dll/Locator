'use strict';
const CACHE = 'locator-1.0.0-stable-hf01';
const ROOT = self.registration.scope;
const FILES = ['./', './index.html', './activation.js?v=1.0.0-stable-1', './app.enc.json?v=1.0.0-stable-1', './manifest.json?v=1.0.0-stable-hf01', './icon.png?v=1.0.0-stable-hf01', './icon512.png?v=1.0.0-stable-hf01'];
const URLS = new Set(FILES.map(file => new URL(file, ROOT).href));

self.addEventListener('install', event => {
  // A complete shell must be cached before this version can activate.
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    // Limit cleanup to Locator's own cache namespace.
    for (const key of await caches.keys()) {
      if (key.startsWith('locator-') && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(ROOT)) return;
  const isShell = request.mode === 'navigate' &&
    (url.pathname === new URL(ROOT).pathname || url.pathname === new URL('index.html', ROOT).pathname);
  if (!isShell && !URLS.has(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(isShell ? new URL('./index.html', ROOT).href : request);
    return cached || fetch(request);
  })());
});
