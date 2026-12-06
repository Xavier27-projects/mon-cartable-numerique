// Mise en cache de tous les fichiers indispensables, version 0.2.2.
const CACHE = 'cartable-v022';
const FICHIERS = ['./index.html','./manifest.json','./icone-192.png','./icone-512.png','./editeur.css?v=022','./application.js?v=022'];
self.addEventListener('install', e => {
    e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
    e.waitUntil(caches.keys().then(ns => Promise.all(ns.filter(n => n.startsWith('cartable-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
    if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
    const url = new URL(e.request.url);
    if (e.request.mode === 'navigate') {
        e.respondWith(fetch(e.request).catch(() => caches.open(CACHE).then(c => c.match('./index.html'))));
    } else {
        e.respondWith(caches.open(CACHE).then(async c => await c.match(e.request) || fetch(e.request)));
    }
});
