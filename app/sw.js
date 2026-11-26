// Naikkan CACHE_NAME setiap rilis supaya HP pengguna mengambil versi baru.
var CACHE_NAME = 'rpo-v1';
var SHELL = ['./', 'index.html', 'app.css', 'main.js', 'parser.js', 'config.js', 'ikon.svg', 'ikon-192.png', 'manifest.webmanifest', '../brand/amajing-labs-logo-kecil.svg'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE_NAME).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE_NAME; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
// Stale-while-revalidate untuk file aplikasi; permintaan lain (AI, font) langsung ke jaringan.
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE_NAME).then(function (c) {
    return c.match(req, { ignoreSearch: true }).then(function (hit) {
      var net = fetch(req).then(function (res) { if (res.ok) c.put(req, res.clone()); return res; }).catch(function () { return hit; });
      return hit || net;
    });
  }));
});
