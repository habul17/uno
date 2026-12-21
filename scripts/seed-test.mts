// Resets the test account: deletes it with everything it owns, then makes it again with sample days.
// Run it with: npm run seed:test   (reads TEST_LOGIN_EMAIL and TEST_LOGIN_PASSWORD from .env.local)
import { neon } from "@neondatabase/serverless";
import { generateRandomString, hashPassword } from "better-auth/crypto";
import { addDays, mondayOf, today } from "../src/lib/day";

const email = process.env.TEST_LOGIN_EMAIL?.trim().toLowerCase();
const password = process.env.TEST_LOGIN_PASSWORD;
const owner = process.env.ALLOWED_EMAIL?.trim().toLowerCase();

if (!email || !password) throw new Error("Set TEST_LOGIN_EMAIL and TEST_LOGIN_PASSWORD in .env.local first.");
// This script deletes the account it names, so it only ever touches a .test address.
if (!email.endsWith(".test") || email === owner) throw new Error("TEST_LOGIN_EMAIL must be a made-up address ending in .test.");

const sql = neon(process.env.DATABASE_URL!);
const now = today();

// Deleting the user also deletes everything it owns (ON DELETE CASCADE).
await sql`delete from "user" where email = ${email}`;

const userId = generateRandomString(32);
await sql`insert into "user" (id, name, email, email_verified, created_at, updated_at) values (${userId}, 'Test', ${email}, true, now(), now())`;
await sql`insert into account (id, account_id, provider_id, user_id, password, created_at, updated_at)
          values (${generateRandomString(32)}, ${userId}, 'credential', ${userId}, ${await hashPassword(password)}, now(), now())`;

// Each pattern runs from the row's first day up to today (the last letter):
// d = done, s = sick, . = nothing (✗ on a past day, still open today).
// "wake up" has 34 days in a row, so it has earned 1 token (at day 30).
// color: one of Loop's 20 (src/lib/palette.ts). "wake up" is white like the owner's own Loop
// habit; the others have none, so they get the colors picked by position.
// "gym" was on every day, then from 6 days ago on 3 days a week, picked so that today is a day off.
const weekday = (day: string) => (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0
const gymDays = [1, 3, 5].reduce((bits, back) => bits | (1 << weekday(addDays(now, -back))), 0);
type Sample = { name: string; priority: number | null; color: number | null; days: string; steps: string[]; plan?: { back: number; days: number }[] };
const samples: Sample[] = [
  { name: "wake up", priority: 1, color: 17, days: "d".repeat(34) + ".", steps: [] },
  { name: "Morning routine", priority: 2, color: null, days: "dddddd.ddddddd.", steps: ["make bed", "drink water", "stretch"] },
  { name: "read", priority: null, color: null, days: "dddddsssdddddd.", steps: [] },
  { name: "no Instagram", priority: null, color: null, days: "ddd.dddddd.", steps: [] },
  { name: "gym", priority: null, color: null, days: "dd.dddd" + ".d.d.d.", steps: [], plan: [{ back: 13, days: 127 }, { back: 6, days: gymDays }] },
];

const ids: Record<string, string> = {};
for (const [position, row] of samples.entries()) {
  const start = addDays(now, -(row.days.length - 1));
  const [{ id }] = await sql`insert into habits (user_id, name, position, priority, start_day, color)
                             values (${userId}, ${row.name}, ${position}, ${row.priority}, ${start}, ${row.color}) returning id`;
  ids[row.name] = id;
  for (const p of row.plan ?? []) {
    await sql`insert into habit_days (habit_id, user_id, from_day, days) values (${id}, ${userId}, ${addDays(now, -p.back)}, ${p.days})`;
  }
  for (const [i, c] of [...row.days].entries()) {
    const status = c === "d" ? "done" : c === "s" ? "sick" : null;
    if (status) await sql`insert into marks (habit_id, user_id, day, status) values (${id}, ${userId}, ${addDays(start, i)}, ${status})`;
  }
  for (const [i, step] of row.steps.entries()) {
    const [s] = await sql`insert into routine_steps (habit_id, user_id, name, position) values (${id}, ${userId}, ${step}, ${i}) returning id`;
    // The first step is already ticked today: the routine shows 1/3.
    if (i === 0) await sql`insert into step_checks (step_id, user_id, day) values (${s.id}, ${userId}, ${now})`;
  }
}

// Today's musts and don'ts: one of each is a row, the other is just for today.
const items = [
  { kind: "must", name: "call the bank", habitId: null },
  { kind: "must", name: "read", habitId: ids["read"] },
  { kind: "dont", name: "no Instagram", habitId: ids["no Instagram"] },
  { kind: "dont", name: "no sugar", habitId: null },
];
for (const it of items) {
  await sql`insert into day_items (user_id, day, kind, habit_id, name) values (${userId}, ${now}, ${it.kind}, ${it.habitId}, ${it.name})`;
  await sql`select pg_sleep(0.01)`; // keeps them in this order (they're listed by when they were made)
}

const week = mondayOf(now);
await sql`insert into week_goals (user_id, week_start, name, done) values (${userId}, ${week}, 'finish the Uno redo', false)`;
await sql`insert into week_goals (user_id, week_start, name, done) values (${userId}, ${week}, 'DSA: arrays', true)`;

// A birthday 3 days from now (shows on the home page) and an exam later on (only on the Dates page).
const birthday = `1970-${addDays(now, 3).slice(5)}`;
await sql`insert into important_dates (user_id, name, day, yearly) values (${userId}, 'Mom''s birthday', ${birthday}, true)`;
await sql`insert into important_dates (user_id, name, day, yearly) values (${userId}, 'Exam', ${addDays(now, 51)}, false)`;

console.log(`Test account ready: ${email}, with ${samples.length} sample rows, musts, don'ts, a week list and 2 dates.`);
