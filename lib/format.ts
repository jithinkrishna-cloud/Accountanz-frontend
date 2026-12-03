const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const inrExact = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 });

export const formatINR = (n: number | null | undefined, exact = false) => (n == null ? "—" : (exact ? inrExact : inr).format(n));

/** API dates are 'YYYY-MM-DD' or 'YYYY-MM-DD HH:MM:SS' (UTC). Displayed as DD-MM-YYYY like the existing app. */
export function formatDate(value: string | null | undefined, withTime = false) {
  if (!value) return "—";
  const [date, time] = value.replace("T", " ").split(" ");
  const [y, m, d] = date.split("-");
  if (!y || !m || !d) return value;
  return `${d}-${m}-${y}${withTime && time ? ` ${time.slice(0, 5)}` : ""}`;
}

/** '2026-11' → 'Nov 2026' */
export function formatPeriod(period: string) {
  const [y, m] = period.split("-").map(Number);
  if (!y || !m) return period;
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");

export const humanize = (value: string) => value.replaceAll("_", " ").replace(/^\w/, (c) => c.toUpperCase());

/** API datetimes are UTC 'YYYY-MM-DD HH:MM:SS' without a zone marker. */
export const parseUtc = (value: string) => new Date(`${value.replace(" ", "T")}Z`);

/** A UTC datetime in the viewer's own timezone (IST for users in India). */
export const formatLocalDateTime = (utc: string) => parseUtc(utc).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

const istParts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** A UTC datetime as Indian time, in the app's DD-MM-YYYY HH:MM style (same for every viewer, wherever they are). */
export function formatIstDateTime(utc: string | null | undefined) {
  if (!utc) return "—";
  const d = parseUtc(utc);
  if (Number.isNaN(d.getTime())) return utc;
  const v = Object.fromEntries(istParts.formatToParts(d).map((x) => [x.type, x.value]));
  return `${v.day}-${v.month}-${v.year} ${v.hour}:${v.minute}`;
}

/** An ISO timestamp (with offset, e.g. a proposed meeting time) in the viewer's own timezone. */
export const formatIsoDateTime = (iso: string) => new Date(iso).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** A meeting's start and end in the viewer's own timezone. */
export const formatMeetingTime = (startUtc: string, endUtc: string) =>
  `${formatLocalDateTime(startUtc)} – ${parseUtc(endUtc).toLocaleTimeString("en-IN", { timeStyle: "short" })}`;

/** A comma-separated list stored as one text field ("ROC filings, Virtual CFO") → its trimmed, non-empty items. */
export const splitList = (v: string | null | undefined) =>
  (v ?? "").split(",").map((s) => s.trim()).filter(Boolean);
