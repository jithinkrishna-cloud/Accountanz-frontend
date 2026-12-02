/*
 * Accountanz meeting-alert service worker. It only handles clicks on "meeting starting / is live" notifications,
 * so a click opens the meeting even after the page that raised it has reloaded or closed (without this, Chrome
 * just opens the site's home page). No caching, no fetch handling.
 */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  // The "Join meeting" button and a click on the message both join; any other button just dismisses.
  if (event.action && event.action !== "join") return;
  const raw = (event.notification.data && event.notification.data.url) || "/";
  const url = new URL(raw, self.location.origin);
  const external = url.origin !== self.location.origin; // Meet / Zoom / Teams link

  event.waitUntil(
    (async () => {
      if (external) return self.clients.openWindow(url.href);
      const tabs = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const tab = tabs.find((c) => new URL(c.url).origin === self.location.origin);
      if (tab) {
        await tab.focus();
        try {
          await tab.navigate(url.href); // works once this worker controls the tab
        } catch {
          // Tab not controlled yet (opened before the worker): the page routes itself on this message.
          tab.postMessage({ type: "meeting-alert-open", url: url.pathname + url.search });
        }
        return;
      }
      return self.clients.openWindow(url.href);
    })(),
  );
});
