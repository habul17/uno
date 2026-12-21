import assert from "node:assert/strict";
import { test } from "node:test";
import type { Mark } from "../db/schema";
import { addDays, inDays, isDay, mondayOf, nextOccurrence, weekLabel } from "./day";
import { daysLabel, daysOn, onDays } from "./days";
import { bestRuns, calendarWeeks, monthDays, monthPercent, streakRuns } from "./stats";
import { replay } from "./streak";
import { allChecked, blocker, type Priority } from "./today";

const every = () => true;

const p = (priority: number, open: boolean): Priority => ({ id: `p${priority}`, name: `P${priority}`, priority, open });

test("priority 1 is never blocked; 2 waits for 1; 3 waits for 1 and 2", () => {
  const all = [p(2, true), p(1, true), p(3, true)];
  assert.equal(blocker(all, 1), null);
  assert.equal(blocker(all, 2)?.id, "p1");
  assert.equal(blocker(all, 3)?.id, "p1");
  assert.equal(blocker([p(1, false), p(2, true), p(3, true)], 3)?.id, "p2");
});

test("other rows wait for every priority, in order", () => {
  assert.equal(blocker([p(1, true), p(2, true)], null)?.id, "p1");
  assert.equal(blocker([p(1, false), p(2, true)], null)?.id, "p2");
  assert.equal(blocker([p(1, false), p(2, false)], null), null);
  assert.equal(blocker([], null), null);
});

test("a gap in the numbers doesn't lock anything for good", () => {
  // Only 1 and 3 are set: 3 waits for 1, and nothing waits for a missing 2.
  assert.equal(blocker([p(1, false), p(3, true)], 3), null);
  assert.equal(blocker([p(1, false), p(3, true)], null)?.id, "p3");
});

test("a routine is done only when every step is ticked", () => {
  const ticked = new Set(["a", "b"]);
  assert.equal(allChecked(["a", "b"], (id) => ticked.has(id)), true);
  assert.equal(allChecked(["a", "b", "c"], (id) => ticked.has(id)), false);
  assert.equal(allChecked([], () => true), false);
});

test("weeks run Monday to Sunday", () => {
  assert.equal(mondayOf("2026-12-21"), "2026-12-21"); // a Monday
  assert.equal(mondayOf("2026-12-27"), "2026-12-21"); // Sunday
  assert.equal(mondayOf("2027-01-01"), "2026-12-28"); // across the year
  assert.equal(weekLabel("2026-12-21"), "Dec 21–27");
  assert.equal(weekLabel("2026-12-28"), "Dec 28 – Jan 3");
});

test("the next time a date comes round", () => {
  const today = "2026-12-21";
  assert.equal(nextOccurrence("2026-12-24", false, today), "2026-12-24");
  assert.equal(nextOccurrence("2026-12-01", false, today), null); // one-time and passed
  assert.equal(nextOccurrence("1990-12-21", true, today), "2026-12-21"); // today counts
  assert.equal(nextOccurrence("1990-03-04", true, today), "2027-03-04");
  assert.equal(nextOccurrence("2000-02-29", true, today), "2027-02-28"); // 2027 has no Feb 29
  assert.equal(nextOccurrence("2000-02-29", true, "2027-03-01"), "2028-02-29");
  assert.equal(nextOccurrence("2028-05-01", true, today), "2028-05-01"); // not before it first happens
});

test("in N days, and real dates only", () => {
  assert.deepEqual([0, 1, 3].map(inDays), ["today", "tomorrow", "in 3 days"]);
  assert.equal(isDay("2026-02-28"), true);
  assert.equal(isDay("2026-02-30"), false);
  assert.equal(isDay("2026-2-3"), false);
  assert.equal(isDay(20261221), false);
});

test("the month: skipped days and an open today don't count", () => {
  const start = "2026-12-01";
  const today = "2026-12-05";
  const marks = new Map<string, Mark>([
    ["2026-12-01", "done"],
    ["2026-12-02", "sick"],
    ["2026-12-03", "done"],
    // 12-04 blank: ✗
  ]);
  const { cells } = replay(start, today, marks, every);
  const days = monthDays(start, today, cells);
  assert.equal(days.length, 31);
  assert.deepEqual(days.slice(0, 6).map((d) => d.cell), ["done", "sick", "done", "miss", "open", null]);
  assert.equal(monthPercent(days), 67); // 2 done of 3 that counted
});

test("days before the row existed stay out of the month", () => {
  const { cells } = replay("2026-12-20", "2026-12-21", new Map([["2026-12-20", "done" as Mark]]), every);
  const days = monthDays("2026-12-20", "2026-12-21", cells);
  assert.equal(days[18].cell, null);
  assert.equal(days[19].cell, "done");
  assert.equal(monthPercent(days), 100);
  assert.equal(monthPercent(monthDays("2026-12-21", "2026-12-21", ["open"])), null);
});

test("tokensBefore is what today can spend", () => {
  const marks = new Map<string, Mark>();
  for (let i = 0; i < 30; i++) marks.set(addDays("2026-01-01", i), "done");
  const today = addDays("2026-01-01", 30);
  marks.set(today, "mistake");
  const r = replay("2026-01-01", today, marks, every);
  assert.equal(r.tokensBefore, 1);
  assert.equal(r.tokens, 0);
  assert.equal(r.canMistake, true);
});

test("a habit's days: what's in force on each day, and how they read", () => {
  // 2026-01-01 is a Thursday. Every day at first, then Mondays only from Tue Jan 6.
  const plan = [
    { fromDay: "2026-01-06", days: 1 },
    { fromDay: "2026-01-01", days: 127 },
  ];
  const on = onDays(plan);
  assert.equal(on("2026-01-02"), true); // Fri, the first plan
  assert.equal(on("2026-01-07"), false); // Wed, Mondays only
  assert.equal(on("2026-01-12"), true); // Mon
  assert.equal(daysOn(plan, "2025-12-31"), 127); // before any change: every day
  assert.equal(onDays([])("2026-01-03"), true);
  assert.equal(daysLabel(127), "Every day");
  assert.equal(daysLabel(31), "Weekdays");
  assert.equal(daysLabel(96), "Weekends");
  assert.equal(daysLabel(1 | 4 | 16), "Mon, Wed, Fri");
});

test("the month leaves days off out of the %", () => {
  // Weekdays only. Thu Jan 1 to Fri Jan 9 has 7 weekdays; Tue Jan 6 was missed. Today is Sat Jan 10, a day off.
  const weekdays = onDays([{ fromDay: "2026-01-01", days: 31 }]);
  const marks = new Map<string, Mark>();
  for (const d of ["01", "02", "05", "07", "08", "09"]) marks.set(`2026-01-${d}`, "done");
  const { cells } = replay("2026-01-01", "2026-01-10", marks, weekdays);
  assert.deepEqual(cells.slice(2, 6), ["off", "off", "done", "miss"]);
  assert.equal(cells[9], "off");
  assert.equal(monthPercent(monthDays("2026-01-01", "2026-01-10", cells)), 86); // 6 of 7
});

test("best streaks: skips and days off pause a run, a ✗ ends it", () => {
  const cells = ["done", "done", "sick", "done", "miss", "done", "off", "done", "done", "fail", "done"] as const;
  const runs = streakRuns("2026-01-01", [...cells]);
  assert.deepEqual(
    runs.map((r) => [r.start, r.end, r.length]),
    [
      ["2026-01-01", "2026-01-04", 3],
      ["2026-01-06", "2026-01-09", 3],
      ["2026-01-11", "2026-01-11", 1],
    ],
  );
  // As long as each other: the newer one first.
  assert.equal(bestRuns(runs, 2)[0].start, "2026-01-06");
  assert.equal(bestRuns(runs).length, 3);
});

test("the calendar: whole weeks, Monday first, back far enough to fill the card", () => {
  // Started Wed Dec 16, 2026; today is Mon Dec 21.
  const cells = ["done", "done", "miss", "done", "sick", "open"] as const;
  const weeks = calendarWeeks("2026-12-16", "2026-12-21", [...cells], 18);
  assert.equal(weeks.length, 18);
  const last = weeks[17];
  assert.equal(last[0].day, "2026-12-21");
  assert.equal(last[0].cell, "open");
  assert.equal(last[1].cell, null); // tomorrow
  const before = weeks[16];
  assert.deepEqual(before.map((d) => d.cell), [null, null, "done", "done", "miss", "done", "sick"]);
  assert.equal(weeks[0][0].day, "2026-08-24");
});
