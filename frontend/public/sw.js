/*
 * Şükran App service worker.
 *
 * Bilerek dar tutuldu; web sitesinin çalışma şeklini değiştirmez:
 * - Yalnızca /assets/ altındaki, adı her yayında değişen dosyalar önbelleğe alınır (hız için).
 * - Sayfalar (index.html), /api, /hubs (SignalR), /uploads, PayTR geçiş sayfası ve başka
 *   alan adlarına giden istekler HİÇ önbelleğe alınmaz: her zaman sunucudan gelir.
 *   Böylece yeni bir yayından sonra eski sürümde takılı kalınmaz.
 * - İnternet yokken bir sayfa açılmaya çalışılırsa "Bağlantı yok" sayfası gösterilir.
 * - Bildirim (Web Push) gelince gösterir; dokununca ilgili sayfayı açar.
 *
 * Acil kapatma: bu dosyanın yerine scripts/sw-kill-switch.js içeriği yayınlanırsa service worker
 * tüm cihazlarda kendini kaldırır ve önbelleği siler.
 */

const ASSET_CACHE = 'sukran-assets-v1';
const OFFLINE_CACHE = 'sukran-offline-v1';
const OFFLINE_URL = '/offline.html';
const KNOWN_CACHES = [ASSET_CACHE, OFFLINE_CACHE];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(OFFLINE_CACHE)
      .then((cache) => cache.add(new Request(OFFLINE_URL, { cache: 'reload' })))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => !KNOWN_CACHES.includes(name)).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Adı içeriğine göre değişen derleme dosyaları: önce önbellek, yoksa ağ.
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith((async () => {
      const cache = await caches.open(ASSET_CACHE);
      const cached = await cache.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok && response.type === 'basic') {
        cache.put(request, response.clone()).catch(() => undefined);
      }
      return response;
    })());
    return;
  }

  // Sayfa açılışları her zaman ağdan; yalnızca ağ yoksa "Bağlantı yok" sayfası.
  if (request.mode === 'navigate' && !url.pathname.startsWith('/api') && url.pathname !== '/paytr-gecis.html') {
    event.respondWith((async () => {
      try {
        return await fetch(request);
      } catch {
        const offline = await caches.match(OFFLINE_URL);
        return offline ?? Response.error();
      }
    })());
  }
  // Diğer her şey (API, SignalR, görseller, PayTR) service worker'a hiç uğramadan normal yolla gider.
});

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }

  const title = data.title || 'Şükran App';
  event.waitUntil(self.registration.showNotification(title, {
    body: data.body || '',
    tag: data.tag || undefined,
    renotify: Boolean(data.tag),
    icon: '/icon-192.png?v=2',
    badge: '/favicon-96.png',
    lang: 'tr',
    data: { url: typeof data.url === 'string' && data.url.startsWith('/') ? data.url : '/' },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/', self.location.origin).href;

  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    // Açık bir Şükran App penceresi varsa onu öne getirip hedef sayfaya götür.
    for (const client of windows) {
      if (new URL(client.url).origin === self.location.origin && 'focus' in client) {
        await client.focus();
        if ('navigate' in client && client.url !== target) {
          try {
            await client.navigate(target);
          } catch {
            // Bazı tarayıcılar kontrol etmediği pencereyi yönlendirmez; öne getirmek yeterli.
          }
        }
        return;
      }
    }
    await self.clients.openWindow(target);
  })());
});
