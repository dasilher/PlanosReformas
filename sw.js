// Guarda la app entera en el móvil para que funcione sin conexión. No toca los datos (están en IndexedDB).
// VERSION la escribe "node version.js": cambia sola cuando cambia algún archivo.
const VERSION = '52625b7439';
const ARCHIVOS = ['./', 'index.html', 'manifest.webmanifest', 'css/estilo.css', 'js/calculos.js', 'js/muebles.js', 'js/plano.js', 'js/obra.js', 'js/reforma.js', 'js/recinto.js', 'js/limites.js', 'js/reparto.js', 'js/acabados.js', 'js/alicatado.js', 'js/aire.js', 'js/tubos.js', 'js/iconos.js', 'js/datos.js', 'js/fotos.js', 'js/planning.js', 'js/pdf.js', 'js/app.js', 'lib/jspdf.js',
  'fuentes/archivo.woff2', 'fuentes/pdf-normal.ttf', 'fuentes/pdf-negrita.ttf', 'fuentes/pdf-titulo.ttf', 'iconos/icono-192.png', 'iconos/icono-512.png', 'iconos/icono-mascara.png', 'ejemplo/dorm1.jpg', 'ejemplo/dorm2.jpg', 'ejemplo/bano.jpg'];
const CACHE = 'planos-' + VERSION;

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS.map((a) => new Request(a, { cache: 'reload' }))))));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((n) => n.startsWith('planos-') && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('message', (e) => { if (e.data === 'actualizar') self.skipWaiting(); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request)));
});
