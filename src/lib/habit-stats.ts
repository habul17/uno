import { CELL } from "./cells";
import { addDays } from "./day";
import { bestRuns, calendarWeeks, monthDays, monthPercent, streakRuns, type CalDay, type Run } from "./stats";
import { replay, type Cell } from "./streak";
import type { Mark } from "../db/schema";

export type HabitStats = {
  streak: number;
  best: number;
  tokens: number;
  percent: number | null; // of this month's days that counted; null when none has yet
  weeks: CalDay[][];
  runs: Run[]; // the longest, longest first
  done: number; // days done since the habit began
};

// Everything a habit's popup shows, worked out from the letters the Habits page already has
// (lib/cells.ts: one per day, today first, " " before the habit began). So it opens at once, and
// today's tap is in it even while it's still saving.
export function habitStats(letters: string, today: string): HabitStats {
  const cells: Cell[] = [...letters].filter((c) => c !== " ").reverse().map((c) => CELL[c]);
  const startDay = addDays(today, 1 - cells.length);
  const marks = new Map<string, Mark>();
  const off = new Set<string>();
  cells.forEach((cell, i) => {
    const day = addDays(startDay, i);
    if (cell === "off") off.add(day);
    else if (cell !== "miss" && cell !== "open") marks.set(day, cell);
  });
  const r = replay(startDay, today, marks, (day) => !off.has(day));
  return {
    streak: r.streak,
    best: r.best,
    tokens: r.tokens,
    percent: monthPercent(monthDays(startDay, today, r.cells)),
    weeks: calendarWeeks(startDay, today, r.cells),
    runs: bestRuns(streakRuns(startDay, r.cells), 3),
    done: r.cells.filter((c) => c === "done").length,
  };
}
