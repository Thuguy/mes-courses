'use strict';
// Cache de l'application pour l'utiliser hors connexion. Les appels aux magasins (Overpass) ne sont pas mis en cache.
const NOM = 'mescourses-v9';
const FICHIERS = ['./', 'index.html', 'app.js', 'recettes.js', 'dico.js', 'etapes.js', 'etapes_a.js', 'etapes_b.js', 'etapes_c.js', 'etapes_d.js', 'images.js', 'manifest.json', 'icon.svg'];
self.addEventListener('install', e => e.waitUntil(caches.open(NOM).then(c => c.addAll(FICHIERS))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== NOM).map(k => caches.delete(k))))));
self.addEventListener('fetch', e => {
  if (new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(NOM).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
