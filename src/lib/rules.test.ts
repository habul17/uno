import assert from "node:assert/strict";
import { test } from "node:test";
import type { Mark } from "../db/schema";
import { addDays, inDays, isDay, mondayOf, nextOccurrence, weekLabel } from "./day";
import { monthDays, monthPercent } from "./stats";
import { replay } from "./streak";
import { allChecked, blocker, type Priority } from "./today";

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
  const { cells } = replay(start, today, marks);
  const days = monthDays(start, today, cells);
  assert.equal(days.length, 31);
  assert.deepEqual(days.slice(0, 6).map((d) => d.cell), ["done", "sick", "done", "miss", "open", null]);
  assert.equal(monthPercent(days), 67); // 2 done of 3 that counted
});

test("days before the row existed stay out of the month", () => {
  const { cells } = replay("2026-12-20", "2026-12-21", new Map([["2026-12-20", "done" as Mark]]));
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
  const r = replay("2026-01-01", today, marks);
  assert.equal(r.tokensBefore, 1);
  assert.equal(r.tokens, 0);
  assert.equal(r.canMistake, true);
});
