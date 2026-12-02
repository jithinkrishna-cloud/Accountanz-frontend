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

/** Show a desktop notification; clicking it focuses the tab and runs `onClick`. No-op without permission. */
export function showBrowserAlert(title: string, body: string, tag: string, onClick: () => void) {
  if (alertPermission() !== "granted") return;
  try {
    const n = new Notification(title, { body, tag, icon: "/favicon.ico", requireInteraction: true });
    n.onclick = () => {
      window.focus();
      onClick();
      n.close();
    };
  } catch {
    // Some browsers (e.g. Android Chrome) only allow notifications from a service worker; the in-app toast still shows.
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
