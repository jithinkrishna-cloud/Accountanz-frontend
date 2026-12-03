/** Hours and minutes as people read them on a timesheet: 90 → "1h 30m", 60 → "1h", 0 → "". No days or weeks. */
export function hm(minutes: number): string {
  if (!minutes) return "";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h && `${h}h`, m && `${m}m`].filter(Boolean).join(" ");
}

/**
 * What people type into a time box: "1h 30m", "45m", "2h", "1:30", "1.5" (hours) or "90m". Returns whole minutes,
 * or null when the text isn't a duration.
 */
export function parseTime(text: string): number | null {
  const s = text.trim().toLowerCase().replace(",", ".");
  if (!s) return null;
  let m = /^(\d{1,2}):([0-5]\d)$/.exec(s);
  if (m) return Number(m[1]) * 60 + Number(m[2]) || null;
  if (/^\d+(\.\d+)?$/.test(s)) return Math.round(Number(s) * 60) || null;
  m = /^(?:(\d+(?:\.\d+)?)\s*h(?:rs?|ours?)?)?\s*(?:(\d+)\s*m(?:in(?:s|utes?)?)?)?$/.exec(s);
  if (!m || (!m[1] && !m[2])) return null;
  return Math.round(Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0)) || null;
}

export const TIME_HINT = "e.g. 1h 30m, 45m, 1:30 or 1.5";

const DAY_MS = 86_400_000;
export const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);

/** Monday of the week holding this date. */
export function mondayOf(iso: string) {
  const dow = new Date(`${iso}T00:00:00Z`).getUTCDay();
  return addDays(iso, -((dow + 6) % 7));
}

const fmt = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { timeZone: "UTC", ...o });
export const weekdayShort = (iso: string) => fmt(iso, { weekday: "short" });
export const dayMonth = (iso: string) => fmt(iso, { day: "numeric", month: "short" });
export const longDay = (iso: string) => fmt(iso, { weekday: "long", day: "numeric", month: "long" });

/** "30 Nov – 6 Dec 2026". */
export function weekLabel(start: string, end: string) {
  const year = end.slice(0, 4);
  return `${dayMonth(start)}${start.slice(0, 4) !== year ? ` ${start.slice(0, 4)}` : ""} – ${dayMonth(end)} ${year}`;
}

/** Today in India, which is the day staff log time against. */
export const todayIst = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
