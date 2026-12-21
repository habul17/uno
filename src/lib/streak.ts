import type { Mark } from "../db/schema";
import { addDays } from "./day";

// What one grid cell shows. A mark, or:
// "open": today, nothing marked yet. "miss": a past day with nothing marked (✗).
// "off": a day the habit isn't on (lib/days.ts), with nothing marked.
export type Cell = Mark | "open" | "miss" | "off";

export type Replay = {
  cells: Cell[]; // one per day, from the row's start day up to today
  streak: number;
  best: number;
  tokens: number; // held now, after today's mark
  tokensBefore: number; // held when today started: what "My mistake" can spend today
  canMistake: boolean; // whether "My mistake" can be used today
  score: number; // the strength ring, 0 to 1, after today's mark
  scoreBefore: number; // the strength ring when today started
};

export const TOKEN_EVERY = 30;
export const MAX_TOKENS = 3;

// The strength ring works like Loop's habit score. Each ✓ moves it about 5% of the way to full,
// and each ✗ takes about 5% of what's there, so a few misses after a long run don't wipe it out.
// 13 ✓ in a row from nothing make 50%. Skips, and today before it has a mark, leave it as it is.
export const SCORE_KEEP = Math.pow(0.5, 1 / 13);

export function nextScore(score: number, done: boolean): number {
  return score * SCORE_KEEP + (done ? 1 - SCORE_KEEP : 0);
}

// The ring for today's mark: what it was when today started, moved by today's ✓ or ✗.
export function scoreWith(scoreBefore: number, todayMark: Cell): number {
  if (todayMark === "done") return nextScore(scoreBefore, true);
  if (todayMark === "fail" || todayMark === "miss") return nextScore(scoreBefore, false);
  return scoreBefore;
}

// Streaks and tokens are never stored. They are worked out again from the marks every time,
// so they can't drift. Only today can change, so past days always replay the same way.
// isOn: whether the habit is on that day. A day off with no mark leaves everything as it is:
// the streak, the tokens, the ring, and "My mistake twice in a row" (it counts picked days only).
export function replay(startDay: string, today: string, marks: Map<string, Mark>, isOn: (day: string) => boolean): Replay {
  const cells: Cell[] = [];
  let streak = 0;
  let best = 0;
  let tokens = 0;
  let lastWasMistake = false;
  let canMistake = false;
  let tokensBefore = 0;
  let score = 0;
  let scoreBefore = 0;

  for (let day = startDay; day <= today; day = addDays(day, 1)) {
    if (day === today) {
      tokensBefore = tokens;
      canMistake = tokens >= 1 && !lastWasMistake;
      scoreBefore = score;
    }

    let cell: Cell = marks.get(day) ?? (!isOn(day) ? "off" : day === today ? "open" : "miss");
    if (cell === "off") {
      cells.push(cell);
      continue;
    }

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

    if (cell === "done") score = nextScore(score, true);
    else if (cell === "fail" || cell === "miss") score = nextScore(score, false);

    lastWasMistake = cell === "mistake";
    cells.push(cell);
  }

  return { cells, streak, best, tokens, tokensBefore, canMistake, score, scoreBefore };
}
