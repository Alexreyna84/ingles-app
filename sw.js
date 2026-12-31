/* Guarda la app en el dispositivo para que funcione sin internet y sin gastar datos.
   Cambia VERSION en cada actualización: así el teléfono sabe que hay archivos nuevos. */
const VERSION = 'ingles-v8';
const ASSETS = [
  './', 'index.html', 'js/app.js', 'js/robot.js', 'js/app.css', 'js/splash.js', 'js/firebase-config.js', 'manifest.webmanifest',
  'vendor/firebase-app-compat.js', 'vendor/firebase-auth-compat.js', 'vendor/firebase-firestore-compat.js',
  'data/niveles.json', 'data/diccionario.json', 'data/nivel-1.json', 'data/nivel-2.json', 'data/clases-1.json', 'data/clases-2.json', 'data/platica.json', 'data/ninos-1.json', 'data/ninos-verbos.json', 'data/verbos.json', 'data/instrucciones-adultos.txt', 'data/instrucciones-ninos.txt',
  'fonts/lexend-latin-400-normal.woff2', 'fonts/lexend-latin-600-normal.woff2', 'fonts/lexend-latin-800-normal.woff2',
  'fonts/baloo-2-latin-600-normal.woff2', 'fonts/baloo-2-latin-800-normal.woff2',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-180.png'
];
let pausa = false; // true cuando la app pide no usar datos del celular
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))));
});
self.addEventListener('message', e => {
  if (e.data === 'actualizar') self.skipWaiting();
  if (e.data && e.data.red) pausa = e.data.red !== 'on';
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== 'ingles-niveles').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') { if (pausa) e.respondWith(Response.error()); return; }
  const url = new URL(req.url);
  if (url.origin !== location.origin) { if (pausa) e.respondWith(Response.error()); return; }
  // Buscar niveles nuevos siempre pregunta a internet.
  if (url.searchParams.has('red')) { e.respondWith(pausa ? Response.error() : fetch(req)); return; }
  // Primero lo guardado en el teléfono: abrir la app no gasta datos.
  const key = req.mode === 'navigate' ? 'index.html' : req;
  e.respondWith(caches.match(key, { ignoreSearch: true }).then(hit => hit || (pausa ? Response.error() : fetch(req).then(r => {
    if (r.ok && url.pathname.indexOf('/data/') === -1) { const c = r.clone(); caches.open(VERSION).then(k => k.put(req, c)); }
    return r;
  }))));
});
