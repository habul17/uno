// Weeks start on Monday in the owner's timezone, not the server's (Vercel runs on UTC).
const TZ = process.env.APP_TIMEZONE ?? "Asia/Kolkata";

export function weekStart(now: Date = new Date()): string {
  const iso = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date.toISOString().slice(0, 10);
}

export function formatWeek(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

export function weeksAgo(iso: string | undefined, current: string): string {
  if (!iso) return "Never";
  const diff = Math.round((Date.parse(current) - Date.parse(iso)) / (7 * 86400000));
  if (diff <= 0) return "This week";
  return diff === 1 ? "1 week ago" : `${diff} weeks ago`;
}
