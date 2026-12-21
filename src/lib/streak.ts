import type { Mark } from "../db/schema";
import { addDays } from "./day";

// What one grid cell shows. A mark, or:
// "open": today, nothing marked yet. "miss": a past day with nothing marked (✗).
export type Cell = Mark | "open" | "miss";

export type Replay = {
  cells: Cell[]; // one per day, from the row's start day up to today
  streak: number;
  best: number;
  tokens: number; // held now, after today's mark
  tokensBefore: number; // held when today started: what "My mistake" can spend today
  canMistake: boolean; // whether "My mistake" can be used today
};

export const TOKEN_EVERY = 30;
export const MAX_TOKENS = 3;

// Streaks and tokens are never stored. They are worked out again from the marks every time,
// so they can't drift. Only today can change, so past days always replay the same way.
export function replay(startDay: string, today: string, marks: Map<string, Mark>): Replay {
  const cells: Cell[] = [];
  let streak = 0;
  let best = 0;
  let tokens = 0;
  let lastWasMistake = false;
  let canMistake = false;
  let tokensBefore = 0;

  for (let day = startDay; day <= today; day = addDays(day, 1)) {
    if (day === today) {
      tokensBefore = tokens;
      canMistake = tokens >= 1 && !lastWasMistake;
    }

    let cell: Cell = marks.get(day) ?? (day === today ? "open" : "miss");

    if (cell === "mistake") {
      if (tokens >= 1 && !lastWasMistake) tokens -= 1;
      else cell = "fail"; // no token left, or yesterday was a mistake too
    }

    if (cell === "done") {
      streak += 1;
      if (streak % TOKEN_EVERY === 0) tokens = Math.min(MAX_TOKENS, tokens + 1);
      best = Math.max(best, streak);
    } else if (cell === "fail" || cell === "miss") {
      streak = 0; // tokens are kept
    }
    // "sick", "travel" and "mistake" pause the streak. "open" waits for today to finish.

    lastWasMistake = cell === "mistake";
    cells.push(cell);
  }

  return { cells, streak, best, tokens, tokensBefore, canMistake };
}
