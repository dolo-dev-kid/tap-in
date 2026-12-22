// Tap In service worker: Web Push display + click-through.
// Registered by frontend/src/notifications.js. Calls ring with
// requireInteraction so they stay on screen until answered/dismissed.
self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) { data = {}; }
  const title = data.title || "Tap In";
  const urgent = Boolean(data.urgent);
  event.waitUntil(self.registration.showNotification(title, {
    body: data.body || "",
    tag: data.tag || "tap-in",
    renotify: true,
    requireInteraction: urgent,
    vibrate: urgent ? [300, 100, 300, 100, 300] : [120],
    data: { url: data.url || "/", type: data.type || "", refId: data.refId || "" }
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil((async () => {
    const windows = await clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if ("focus" in client) { await client.focus(); return; }
    }
    if (clients.openWindow) await clients.openWindow(url);
  })());
});
