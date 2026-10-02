self.addEventListener('push', (event) => {
  if (!event.data) return;
  let data;
  try { data = event.data.json(); } catch { data = { title: 'Canyon Apts', body: event.data.text() }; }
  event.waitUntil(
    self.registration.showNotification(data.title || 'Canyon Apts', {
      body: data.body || '',
      icon: '/icons/staff-192.png',
      badge: '/icons/staff-192.png',
      data: { url: data.url || '/staff' },
      requireInteraction: true,
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data?.url || '/staff';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          client.navigate(url);
          return client.focus();
        }
      }
      if (clients.openWindow) return clients.openWindow(url);
    })
  );
});

// Chrome only treats a site as installable if its service worker has a fetch
// handler. This is a deliberate network-only passthrough — no caching, so the
// staff app never serves stale bookings, rent or tenant data from disk.
self.addEventListener('fetch', () => {});
