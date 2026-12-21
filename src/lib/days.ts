// A habit's days: 7 bits, Monday = 1, Tuesday = 2, Wednesday = 4 … Sunday = 64. 127 is every day.
// A habit keeps a plan of changes (the habit_days table); with none, every day is on.
export const EVERY_DAY = 127;
export const DAY_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];
export const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export type DayPlan = { fromDay: string; days: number };

// 0 for Monday … 6 for Sunday.
export function weekdayIndex(day: string): number {
  const [y, m, d] = day.split("-").map(Number);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

export function dayBit(day: string): number {
  return 1 << weekdayIndex(day);
}

export function isOnDay(days: number, day: string): boolean {
  return (days & dayBit(day)) !== 0;
}

// At least one day, and only the 7 bits.
export function validDays(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= EVERY_DAY;
}

// The days in force on a day: the plan's latest change on or before it.
export function daysOn(plan: DayPlan[], day: string): number {
  let days = EVERY_DAY;
  let from = "";
  for (const p of plan) {
    if (p.fromDay <= day && p.fromDay >= from) {
      days = p.days;
      from = p.fromDay;
    }
  }
  return days;
}

// Whether the habit is on, for any day.
export function onDays(plan: DayPlan[]): (day: string) => boolean {
  if (plan.length === 0) return () => true;
  return (day) => isOnDay(daysOn(plan, day), day);
}

// "Every day", "Weekdays", "Weekends", or "Mon, Wed, Fri".
export function daysLabel(days: number): string {
  if (days === EVERY_DAY) return "Every day";
  if (days === 31) return "Weekdays";
  if (days === 96) return "Weekends";
  return DAY_NAMES.filter((_, i) => days & (1 << i)).join(", ");
}
