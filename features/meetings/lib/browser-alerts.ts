/**
 * Browser (desktop) notifications for "meeting starting". Uses the Notification API, which works while any
 * Accountanz tab is open. The permission prompt can only follow a click, so it's asked from the profile menu.
 */

export type AlertPermission = "granted" | "denied" | "default" | "unsupported";

export function alertPermission(): AlertPermission {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return Notification.permission;
}

export async function askAlertPermission(): Promise<AlertPermission> {
  if (alertPermission() === "unsupported") return "unsupported";
  try {
    return await Notification.requestPermission();
  } catch {
    return alertPermission();
  }
}

const SW_URL = "/meeting-alerts-sw.js";
let swReady: Promise<ServiceWorkerRegistration | null> | null = null;

/**
 * The small service worker that handles notification clicks (public/meeting-alerts-sw.js). With it, a click opens
 * the meeting even after the page that raised the alert reloaded or closed; a plain `new Notification` click then
 * just opens the site's home page.
 */
export function meetingAlertWorker() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return Promise.resolve(null);
  swReady ??= navigator.serviceWorker
    .register(SW_URL, { scope: "/" })
    .then(() => navigator.serviceWorker.ready)
    .catch(() => null);
  return swReady;
}

/**
 * Show a desktop notification that opens `url` when clicked (a path in this app, or an outside meeting link).
 * No-op without permission.
 */
export async function showBrowserAlert(title: string, body: string, tag: string, url: string) {
  if (alertPermission() !== "granted") return;
  // Absolute link, so the worker and the page agree on where it goes (a room path becomes http://host/app/meetings/3/room).
  const link = new URL(url, location.origin).href;
  const options: NotificationOptions = { body, tag, icon: "/favicon.ico", requireInteraction: true, data: { url: link } };
  const reg = await meetingAlertWorker();
  if (reg) {
    try {
      // Action buttons are only allowed on worker notifications; Windows shows "Join meeting" next to Close.
      await reg.showNotification(title, { ...options, actions: [{ action: "join", title: "Join meeting" }] } as NotificationOptions);
      return;
    } catch {
      // fall through to a page notification
    }
  }
  try {
    const n = new Notification(title, options);
    n.onclick = () => {
      window.focus();
      if (new URL(link).origin !== location.origin) window.open(link, "_blank", "noopener,noreferrer");
      else location.assign(link);
      n.close();
    };
  } catch {
    // Some browsers only allow notifications from a service worker; the in-app toast still shows.
  }
}

// ── Which meetings were already announced (shared by all tabs, so two open tabs don't both alert) ──
const SEEN_KEY = "az-meeting-alerts";

function readSeen(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

/** True the first time a meeting (id + start time) is claimed for an alert; false after that. */
export function claimAlert(key: string) {
  const seen = readSeen();
  if (seen.includes(key)) return false;
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...seen, key].slice(-50)));
  } catch {
    // Storage blocked: the alert may repeat on reload, which is acceptable.
  }
  return true;
}
