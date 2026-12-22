// Which celebration a ✓ earns, worked out from today's letters before and after the tap
// (lib/cells.ts: "d" ✓, "s" sick, "t" travel, "m" my mistake, "f" ✗, "o" open, "r" day off).
// Pure, so the rules are tested on their own (moments.test.ts); useBoard.tsx shows the result.

export type Moment =
  | { kind: "streak"; id: string; days: number; token: boolean }
  | { kind: "habits" }
  | { kind: "musts"; count: number };

export type MomentRow = { id: string; streakIfDone: number; tokenIfDone: boolean };
export type MustLine = { id: string; habitId: string | null };

// Counts as done for "all done": a ✓, or a Sick or Travel skip. A "My mistake" skip doesn't,
// so a day with one never celebrates.
const HANDLED = new Set(["d", "s", "t"]);

// 7 days, then every 30 (the days a token comes, lib/streak.ts).
export function isMilestone(days: number): boolean {
  return days === 7 || (days > 0 && days % 30 === 0);
}

function allHabits(rows: MomentRow[], codes: Record<string, string>): boolean {
  const on = rows.filter((r) => codes[r.id] !== "r");
  return on.length > 0 && on.every((r) => HANDLED.has(codes[r.id]));
}

function allMusts(musts: MustLine[], codes: Record<string, string>, items: Record<string, boolean>): boolean {
  return musts.length > 0 && musts.every((m) => (m.habitId ? HANDLED.has(codes[m.habitId]) : items[m.id] === true));
}

// The moments one ✓ reaches, biggest first: a streak, then all habits, then all musts.
// ticked: the habit this tap made ✓ (a routine counts when its last step is ticked), or null
// for a task. Only a moment this tap reached counts, not one that was already true.
export function momentsOf({
  rows,
  musts,
  ticked,
  before,
  after,
  itemsBefore,
  itemsAfter,
}: {
  rows: MomentRow[];
  musts: MustLine[];
  ticked: string | null;
  before: Record<string, string>;
  after: Record<string, string>;
  itemsBefore: Record<string, boolean>;
  itemsAfter: Record<string, boolean>;
}): Moment[] {
  const found: Moment[] = [];
  const row = ticked ? rows.find((r) => r.id === ticked) : undefined;
  if (row && before[row.id] !== "d" && after[row.id] === "d" && isMilestone(row.streakIfDone))
    found.push({ kind: "streak", id: row.id, days: row.streakIfDone, token: row.tokenIfDone });
  if (!allHabits(rows, before) && allHabits(rows, after)) found.push({ kind: "habits" });
  if (!allMusts(musts, before, itemsBefore) && allMusts(musts, after, itemsAfter)) found.push({ kind: "musts", count: musts.length });
  return found;
}

// What "once a day" remembers a moment by.
export function momentKey(m: Moment): string {
  return m.kind === "streak" ? `streak:${m.id}` : m.kind;
}
