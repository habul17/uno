import assert from "node:assert/strict";
import { test } from "node:test";
import type { Mark } from "../db/schema";
import { addDays } from "./day";
import { replay } from "./streak";

const START = "2026-01-01";

// Builds the marks for consecutive days from START. null leaves a day blank.
function run(days: (Mark | null)[], todayBlank = false) {
  const marks = new Map<string, Mark>();
  days.forEach((m, i) => {
    if (m) marks.set(addDays(START, i), m);
  });
  const today = addDays(START, days.length - (todayBlank ? 0 : 1));
  return replay(START, today, marks);
}

const done = (n: number): Mark[] => Array(n).fill("done");

test("the 30th done day earns 1 token", () => {
  assert.equal(run(done(29)).tokens, 0);
  const r = run(done(30));
  assert.equal(r.tokens, 1);
  assert.equal(r.streak, 30);
});

test("a token earned while holding 3 is lost", () => {
  assert.equal(run(done(90)).tokens, 3);
  assert.equal(run(done(120)).tokens, 3);
});

test("My mistake spends 1 token and pauses the streak", () => {
  const r = run([...done(30), "mistake", "done"]);
  assert.equal(r.tokens, 0);
  assert.equal(r.streak, 31);
  assert.equal(r.cells[30], "mistake");
});

test("a second mistake in a row becomes fail", () => {
  const r = run([...done(60), "mistake", "mistake"]);
  assert.equal(r.cells[61], "fail");
  assert.equal(r.streak, 0);
  assert.equal(r.tokens, 1);
});

test("a mistake with no token becomes fail", () => {
  const r = run([...done(5), "mistake"]);
  assert.equal(r.cells[5], "fail");
  assert.equal(r.streak, 0);
});

test("mistake, sick, mistake is allowed: the mistakes are not in a row", () => {
  const r = run([...done(60), "mistake", "sick", "mistake", "done"]);
  assert.deepEqual(r.cells.slice(60), ["mistake", "sick", "mistake", "done"]);
  assert.equal(r.streak, 61);
  assert.equal(r.tokens, 0);
});

test("sick and travel pause the streak, for many days", () => {
  const r = run([...done(5), "sick", "sick", "travel", "travel", "done"]);
  assert.equal(r.streak, 6);
});

test("a blank past day is ✗: it resets the streak but keeps tokens", () => {
  const r = run([...done(30), null, "done"]);
  assert.equal(r.cells[30], "miss");
  assert.equal(r.streak, 1);
  assert.equal(r.tokens, 1);
  assert.equal(r.best, 30);
});

test("a new streak earns again at its own day 30", () => {
  assert.equal(run([...done(30), null, ...done(30)]).tokens, 2);
});

test("a blank today is open and doesn't break the streak", () => {
  const r = run(done(3), true);
  assert.equal(r.cells.at(-1), "open");
  assert.equal(r.streak, 3);
});

test("canMistake needs a token and no mistake yesterday", () => {
  assert.equal(run(done(5), true).canMistake, false);
  assert.equal(run(done(30), true).canMistake, true);
  assert.equal(run([...done(60), "mistake"], true).canMistake, false);
  assert.equal(run([...done(60), "mistake", "sick"], true).canMistake, true);
});
