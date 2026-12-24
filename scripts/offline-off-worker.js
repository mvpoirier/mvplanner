// Written to dist/sw.js when the offline copy is switched off (OFFLINE_COPY in vite.config.ts):
// removes the saved copies and itself from every browser that has them.
self.addEventListener('install', () => void self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith('mvplanner-offline-')).map((k) => caches.delete(k)));
      await self.registration.unregister();
    })(),
  );
});
