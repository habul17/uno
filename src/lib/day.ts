// A "day" is a calendar date string, "YYYY-MM-DD", in the owner's timezone.
// The day ends at midnight there, not on the server's clock (Vercel runs on UTC).
export const TZ = process.env.APP_TIMEZONE ?? "Asia/Kolkata";

export function dayIn(tz: string, now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function today(now?: Date): string {
  return dayIn(TZ, now);
}

function utc(day: string): number {
  const [y, m, d] = day.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

export function addDays(day: string, n: number): string {
  return new Date(utc(day) + n * 86400000).toISOString().slice(0, 10);
}

// How many days from a to b (positive when b is later).
export function daysFrom(a: string, b: string): number {
  return Math.round((utc(b) - utc(a)) / 86400000);
}

export function weekday(day: string): string {
  return new Date(utc(day)).toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
}

export function dayOfMonth(day: string): number {
  return Number(day.slice(8, 10));
}

// "Dec"
export function monthShort(day: string): string {
  return new Date(utc(day)).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });
}

export function isDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return addDays(value, 0) === value; // rejects 2026-02-30 and the like
}

// The Monday of the week a day is in. Weeks run Monday to Sunday.
export function mondayOf(day: string): string {
  const sunday0 = new Date(utc(day)).getUTCDay();
  return addDays(day, -((sunday0 + 6) % 7));
}

// "Dec 21"
export function shortDate(day: string): string {
  return new Date(utc(day)).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

// "Dec 21–27", or "Dec 28 – Jan 3" when the week spans two months.
export function weekLabel(monday: string): string {
  const sunday = addDays(monday, 6);
  return monday.slice(5, 7) === sunday.slice(5, 7) ? `${shortDate(monday)}–${dayOfMonth(sunday)}` : `${shortDate(monday)} – ${shortDate(sunday)}`;
}

function isLeap(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

// The next time a date comes round, today included: null when a one-time date has passed.
// A yearly Feb 29 falls on Feb 28 in other years.
export function nextOccurrence(day: string, yearly: boolean, today: string): string | null {
  if (day >= today) return day;
  if (!yearly) return null;
  const monthDay = day.slice(5);
  const year = Number(today.slice(0, 4));
  for (const y of [year, year + 1]) {
    const d = monthDay === "02-29" && !isLeap(y) ? `${y}-02-28` : `${y}-${monthDay}`;
    if (d >= today) return d;
  }
  return null;
}

// "today", "tomorrow", "in 3 days"
export function inDays(n: number): string {
  if (n === 0) return "today";
  if (n === 1) return "tomorrow";
  return `in ${n} days`;
}
