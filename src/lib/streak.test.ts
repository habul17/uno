import assert from "node:assert/strict";
import { test } from "node:test";
import type { Mark } from "../db/schema";
import { addDays, daysFrom } from "./day";
import { nextScore, replay, scoreWith } from "./streak";

const START = "2026-01-01";

// Builds the marks for consecutive days from START. null leaves a day blank.
// isOn: the habit's days; every day unless a test says otherwise.
function run(days: (Mark | null)[], todayBlank = false, isOn: (day: string) => boolean = () => true) {
  const marks = new Map<string, Mark>();
  days.forEach((m, i) => {
    if (m) marks.set(addDays(START, i), m);
  });
  const today = addDays(START, days.length - (todayBlank ? 0 : 1));
  return replay(START, today, marks, isOn);
}

// On every other day from START: day 0, 2, 4 …
const everyOther = (day: string) => daysFrom(START, day) % 2 === 0;
// done on the days it's on, blank on the days off, for n calendar days.
const doneOnPicked = (n: number): (Mark | null)[] => Array.from({ length: n }, (_, i) => (i % 2 === 0 ? "done" : null));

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

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

test("13 done days in a row make the ring half full, like Loop", () => {
  near(run(done(13)).score, 0.5);
});

test("a skip leaves the ring as it is", () => {
  near(run([...done(5), "sick", "travel"]).score, run(done(5)).score);
});

test("a missed day and a ✗ both take the ring down", () => {
  const ten = run(done(10)).score;
  near(run([...done(10), null, "done"]).score, nextScore(nextScore(ten, false), true));
  // No token yet, so "My mistake" marks ✗.
  near(run([...done(10), "mistake"]).score, nextScore(ten, false));
});

test("today without a mark leaves the ring where yesterday left it", () => {
  const r = run(done(8), true);
  near(r.score, run(done(8)).score);
  near(r.scoreBefore, r.score);
});

test("the ring after today's tap matches what the server works out", () => {
  const open = run(done(8), true);
  near(scoreWith(open.scoreBefore, "done"), run(done(9)).score);
  near(scoreWith(open.scoreBefore, "sick"), open.scoreBefore);
  near(scoreWith(open.scoreBefore, "fail"), nextScore(open.scoreBefore, false));
});

test("days off keep the streak going, and don't count as missed", () => {
  const r = run(doneOnPicked(21), false, everyOther);
  assert.equal(r.streak, 11);
  assert.equal(r.cells[1], "off");
  near(r.score, run(done(11)).score);
});

test("the token comes on the 30th day the habit is on", () => {
  assert.equal(run(doneOnPicked(57), false, everyOther).tokens, 0); // 29 picked days
  assert.equal(run(doneOnPicked(59), false, everyOther).tokens, 1); // 30
});

test("My mistake, a day off, then My mistake again counts as 2 in a row", () => {
  // 60 picked days done: 2 tokens. Then a mistake, a day off, and another mistake.
  const r = run([...doneOnPicked(120), "mistake", null, "mistake"], false, everyOther);
  assert.equal(r.cells[120], "mistake");
  assert.equal(r.cells[121], "off");
  assert.equal(r.cells[122], "fail");
  assert.equal(r.tokens, 1);
});

test("today, on a day off, is off and not open", () => {
  const r = run(doneOnPicked(11), true, everyOther); // today is day 11, a day off
  assert.equal(r.cells.at(-1), "off");
});
