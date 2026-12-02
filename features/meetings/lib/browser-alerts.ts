/**
 * Browser (desktop) notifications for "meeting starting". Open tabs raise them by polling (Notification API); with
 * Web Push the server also sends them when no tab is open. The permission prompt can only follow a click, so it's
 * asked from the profile menu.
 */
import { api } from "@/lib/api-client";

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

// ── Web Push: the server sends the same alerts when no Accountanz tab is open (the browser must be running) ──

const base64ToBytes = (b64: string) => {
  const s = atob((b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
};

/**
 * Subscribe this browser for the signed-in user (needs notification permission). Safe to call on every page load:
 * it reuses the existing subscription and re-links it to whoever is signed in now. Returns false when the server or
 * browser doesn't support Web Push; the open-tab alerts still work then.
 */
export async function enablePush() {
  if (alertPermission() !== "granted") return false;
  const reg = await meetingAlertWorker();
  if (!reg || !("pushManager" in reg)) return false;
  try {
    const { publicKey } = await api<{ publicKey: string | null }>("/me/push/public-key");
    if (!publicKey) return false;
    let sub = await reg.pushManager.getSubscription();
    // A subscription made with a different server key (keys rotated) can't receive our pushes: replace it.
    const key = sub?.options.applicationServerKey;
    if (sub && key && btoa(String.fromCharCode(...new Uint8Array(key))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") !== publicKey) {
      await sub.unsubscribe();
      sub = null;
    }
    sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64ToBytes(publicKey) });
    const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
    await api("/me/push/subscriptions", { method: "POST", body: { endpoint: json.endpoint, keys: json.keys } });
    return true;
  } catch {
    return false;
  }
}

/** On sign-out: stop pushes to this browser, so the next person using it doesn't get the previous user's alerts. */
export async function disablePush() {
  try {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const reg = await navigator.serviceWorker.getRegistration("/");
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) return;
    await api("/me/push/subscriptions/remove", { method: "POST", body: { endpoint: sub.endpoint } }).catch(() => undefined);
    await sub.unsubscribe();
  } catch {
    // Best effort; the server also drops subscriptions the push service reports gone.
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
