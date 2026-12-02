/*
 * Accountanz meeting-alert service worker. It shows "meeting starting / is live" alerts the server pushes (Web Push,
 * so they arrive with no Accountanz tab open) and handles clicks on them, so a click opens the meeting even after
 * the page that raised it has reloaded or closed (without this, Chrome just opens the site's home page).
 * No caching, no fetch handling.
 */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

// Server push: { title, body, tag, url }. The tag matches the open-tab alert, so the two replace each other.
self.addEventListener("push", (event) => {
  let d = {};
  try {
    d = event.data ? event.data.json() : {};
  } catch {
    d = { title: "Accountanz", body: event.data ? event.data.text() : "" };
  }
  const url = new URL(d.url || "/", self.location.origin).href;
  event.waitUntil(
    self.registration.showNotification(d.title || "Meeting alert", {
      body: d.body || "",
      tag: d.tag || undefined,
      icon: "/favicon.ico",
      requireInteraction: true,
      data: { url },
      actions: [{ action: "join", title: "Join meeting" }],
    }),
  );
});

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
