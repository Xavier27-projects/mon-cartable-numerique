// Cache de la page d'accueil. Changer la version à chaque mise à jour.
const CACHE = 'cartable-v01';
const FICHIERS = ['./index.html', './manifest.json', './icone-192.png', './icone-512.png'];
self.addEventListener('install', evenement => {
    evenement.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FICHIERS)));
});
self.addEventListener('activate', evenement => {
    evenement.waitUntil(caches.keys().then(noms => Promise.all(noms.filter(nom => nom.startsWith('cartable-') && nom !== CACHE).map(nom => caches.delete(nom)))));
});
self.addEventListener('fetch', evenement => {
    if (evenement.request.method !== 'GET' || new URL(evenement.request.url).origin !== self.location.origin) return;
    evenement.respondWith(fetch(evenement.request).catch(async () => {
        const cache = await caches.open(CACHE);
        return await cache.match(evenement.request) || (evenement.request.mode === 'navigate' ? await cache.match('./index.html') : Response.error());
    }));
});
