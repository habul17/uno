import { addDays, daysFrom, mondayOf } from "./day";
import type { Cell } from "./streak";

// The row page's month: one entry per day of the month the day "today" is in.
// cells come from replay(): one per day from the row's start day up to today.
export type CalDay = { day: string; cell: Cell | null }; // null: before the row existed, or still to come

export function monthDays(startDay: string, today: string, cells: Cell[]): CalDay[] {
  const first = today.slice(0, 8) + "01";
  const out: CalDay[] = [];
  for (let day = first; day.slice(0, 7) === first.slice(0, 7); day = addDays(day, 1)) {
    const i = daysFrom(startDay, day);
    out.push({ day, cell: day <= today && i >= 0 ? cells[i] : null });
  }
  return out;
}

// Done days out of the days that counted this month. Skipped days don't count either way,
// and today only counts once it has a mark. null when no day has counted yet.
export function monthPercent(days: CalDay[]): number | null {
  let done = 0;
  let counted = 0;
  for (const { cell } of days) {
    if (cell === "done") done += 1;
    if (cell === "done" || cell === "fail" || cell === "miss") counted += 1;
  }
  return counted ? Math.round((done * 100) / counted) : null;
}

// A run of done days, counted the way the streak is: skips and days off pause it, ✗ ends it.
export type Run = { start: string; end: string; length: number };

export function streakRuns(startDay: string, cells: Cell[]): Run[] {
  const out: Run[] = [];
  let run: Run | null = null;
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    const day = addDays(startDay, i);
    if (cell === "done") {
      if (run) {
        run.end = day;
        run.length += 1;
      } else run = { start: day, end: day, length: 1 };
    } else if (cell === "fail" || cell === "miss") {
      if (run) out.push(run);
      run = null;
    }
  }
  if (run) out.push(run);
  return out;
}

// The longest runs, longest first (the newer one first when two are as long).
export function bestRuns(runs: Run[], n = 5): Run[] {
  return [...runs].sort((a, b) => b.length - a.length || b.end.localeCompare(a.end)).slice(0, n);
}

// The calendar: one column per week, Monday to Sunday, oldest first, from the habit's first week
// (or at least `weeks` back, so the card is never half empty) up to this week.
// cell is null for a day before the habit, or still to come.
export function calendarWeeks(startDay: string, today: string, cells: Cell[], weeks = 18): CalDay[][] {
  const last = mondayOf(today);
  const back = addDays(last, -7 * (weeks - 1));
  const first = mondayOf(startDay) < back ? mondayOf(startDay) : back;
  const out: CalDay[][] = [];
  for (let monday = first; monday <= last; monday = addDays(monday, 7)) {
    out.push(
      Array.from({ length: 7 }, (_, i) => {
        const day = addDays(monday, i);
        const k = daysFrom(startDay, day);
        return { day, cell: day <= today && k >= 0 ? (cells[k] ?? null) : null };
      }),
    );
  }
  return out;
}
