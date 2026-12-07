/*
 * ACİL DURUM: service worker'ı tüm cihazlardan kaldırır.
 *
 * Kullanım: bu dosyanın içeriğini frontend/public/sw.js yerine koyup frontend'i yayınlayın.
 * Her cihaz bir sonraki açılışta (en geç 24 saat içinde) bu sürümü indirir; önbelleği siler,
 * kendini kaldırır ve açık sayfaları yeniler. Bildirim abonelikleri de iptal olur.
 * Sorun giderildikten sonra normal sw.js'i geri koyup tekrar yayınlayın.
 */
self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.map((name) => caches.delete(name)));
    await self.registration.unregister();
    const windows = await self.clients.matchAll({ type: 'window' });
    windows.forEach((client) => client.navigate(client.url));
  })());
});
