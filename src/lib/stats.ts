import { addDays, daysFrom } from "./day";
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
