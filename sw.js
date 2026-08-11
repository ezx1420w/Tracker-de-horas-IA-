/* ═══════════════════════════════════════════════════════════
   PRÁCTICAS PROFESIONALIZANTES — sw.js
   Service Worker para funcionamiento offline (PWA)
   Estrategia: Cache-First para recursos estáticos
═══════════════════════════════════════════════════════════ */

const CACHE_NAME    = 'practicas-pwa-v1';
const CACHE_URLS    = [
  './',
  './index.html',
  './styles.css',
  './script.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap',
];

/* ── Instalación: cachear todos los recursos estáticos ── */
self.addEventListener('install', event => {
  console.log('[SW] Instalando Service Worker...');
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      console.log('[SW] Cacheando recursos de la app');
      // Cachear recursos externos con manejo de errores
      return cache.addAll(CACHE_URLS).catch(err => {
        console.warn('[SW] Algunos recursos no se cachearon:', err);
      });
    }).then(() => {
      // Activar inmediatamente sin esperar a que se cierre la pestaña
      return self.skipWaiting();
    })
  );
});

/* ── Activación: limpiar cachés viejos ── */
self.addEventListener('activate', event => {
  console.log('[SW] Activando Service Worker...');
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== CACHE_NAME)
          .map(key => {
            console.log('[SW] Eliminando caché viejo:', key);
            return caches.delete(key);
          })
      )
    ).then(() => {
      // Tomar control de todas las pestañas abiertas de inmediato
      return self.clients.claim();
    })
  );
});

/* ── Intercepción de requests: Cache-First strategy ── */
self.addEventListener('fetch', event => {
  // Solo manejar requests GET
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then(cachedResponse => {
      // Si está en caché, devolver desde caché (funciona offline)
      if (cachedResponse) {
        return cachedResponse;
      }

      // Si no está en caché, intentar la red y guardar copia
      return fetch(event.request).then(networkResponse => {
        // Solo cachear respuestas válidas
        if (
          networkResponse &&
          networkResponse.status === 200 &&
          networkResponse.type !== 'opaque'
        ) {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then(cache => {
            cache.put(event.request, responseToCache);
          });
        }
        return networkResponse;
      }).catch(() => {
        // Sin red y sin caché: devolver página de fallback si existe
        if (event.request.destination === 'document') {
          return caches.match('./index.html');
        }
      });
    })
  );
});
