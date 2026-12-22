import assert from "node:assert/strict";
import { test } from "node:test";
import { isMilestone, momentKey, momentsOf, type MomentRow } from "./moments";

const row = (id: string, streakIfDone = 3, tokenIfDone = false): MomentRow => ({ id, streakIfDone, tokenIfDone });
const none = {};

test("milestones: 7 days, then every 30", () => {
  assert.deepEqual(
    [1, 6, 7, 8, 14, 29, 30, 31, 60, 90, 100, 120].filter(isMilestone),
    [7, 30, 60, 90, 120],
  );
  assert.equal(isMilestone(0), false);
});

test("the last habit's ✓ celebrates all habits; days off don't count", () => {
  const rows = [row("a"), row("b"), row("c")];
  const before = { a: "d", b: "o", c: "r" };
  const after = { a: "d", b: "d", c: "r" };
  assert.deepEqual(momentsOf({ rows, musts: [], ticked: "b", before, after, itemsBefore: none, itemsAfter: none }), [{ kind: "habits" }]);
});

test("a Sick or Travel skip counts as done, a My mistake skip doesn't", () => {
  const rows = [row("a"), row("b")];
  const sick = momentsOf({ rows, musts: [], ticked: "b", before: { a: "s", b: "o" }, after: { a: "s", b: "d" }, itemsBefore: none, itemsAfter: none });
  assert.deepEqual(sick, [{ kind: "habits" }]);
  const mistake = momentsOf({ rows, musts: [], ticked: "b", before: { a: "m", b: "o" }, after: { a: "m", b: "d" }, itemsBefore: none, itemsAfter: none });
  assert.deepEqual(mistake, []);
});

test("nothing new when everything was already done before the tap", () => {
  const rows = [row("a")];
  const r = momentsOf({ rows, musts: [], ticked: "a", before: { a: "d" }, after: { a: "d" }, itemsBefore: none, itemsAfter: none });
  assert.deepEqual(r, []);
});

test("one tap can reach all three; the streak comes first", () => {
  const rows = [row("a", 30, true), row("b")];
  const musts = [
    { id: "m1", habitId: "a" },
    { id: "m2", habitId: null },
  ];
  const r = momentsOf({
    rows,
    musts,
    ticked: "a",
    before: { a: "o", b: "d" },
    after: { a: "d", b: "d" },
    itemsBefore: { m2: true },
    itemsAfter: { m2: true },
  });
  assert.deepEqual(r, [{ kind: "streak", id: "a", days: 30, token: true }, { kind: "habits" }, { kind: "musts", count: 2 }]);
  assert.deepEqual(r.map(momentKey), ["streak:a", "habits", "musts"]);
});

test("a task ticked last finishes the musts, and fewer than 3 musts still count", () => {
  const musts = [
    { id: "m1", habitId: null },
    { id: "m2", habitId: null },
  ];
  const r = momentsOf({ rows: [row("a")], musts, ticked: null, before: { a: "o" }, after: { a: "o" }, itemsBefore: { m1: true }, itemsAfter: { m1: true, m2: true } });
  assert.deepEqual(r, [{ kind: "musts", count: 2 }]);
});

test("no musts, no musts moment; a streak needs this tap's ✓", () => {
  const rows = [row("a", 7), row("b")];
  assert.deepEqual(momentsOf({ rows, musts: [], ticked: null, before: { a: "o", b: "o" }, after: { a: "o", b: "o" }, itemsBefore: none, itemsAfter: none }), []);
  // a was already ✓: undoing and redoing is handled by "once a day", but a ✓ that was there doesn't count.
  assert.deepEqual(momentsOf({ rows, musts: [], ticked: "a", before: { a: "d", b: "o" }, after: { a: "d", b: "o" }, itemsBefore: none, itemsAfter: none }), []);
  assert.deepEqual(momentsOf({ rows, musts: [], ticked: "a", before: { a: "o", b: "o" }, after: { a: "d", b: "o" }, itemsBefore: none, itemsAfter: none }), [
    { kind: "streak", id: "a", days: 7, token: false },
  ]);
});
