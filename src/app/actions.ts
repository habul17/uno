"use server";

import { and, count, eq, isNotNull, max, ne, or, sql, type SQL } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  dayItems,
  habitDays,
  habits,
  importantDates,
  ITEM_KINDS,
  marks,
  routineSteps,
  stepChecks,
  weekGoals,
  type ItemKind,
  type Mark,
} from "@/db/schema";
import { addDays, isDay, mondayOf, today } from "@/lib/day";
import { dayBit, EVERY_DAY, isOnDay, onDays, validDays } from "@/lib/days";
import { colorIndex, isColor, NEW_COLOR } from "@/lib/palette";
import { requireUser } from "@/lib/session";
import { replay } from "@/lib/streak";
import { blocker } from "@/lib/today";

// Every action takes ids only and works out "today" itself, so a past day can never change.

const UUID = /^[0-9a-f-]{36}$/i;
const MAX_ITEMS = 3; // musts, don'ts and week goals
const MAX_STEPS = 20;

function refresh() {
  revalidatePath("/", "layout");
}

function id(value: unknown): string {
  if (typeof value !== "string" || !UUID.test(value)) throw new Error("Not found");
  return value;
}

// A new item's id comes from the phone, so the row it shows while saving is the same row once
// saved (otherwise its slide-in plays twice). Only a well-formed UUID is accepted; one that's
// already taken makes the insert fail, and the phone says it didn't save.
const NEW_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function newId(value: unknown): string {
  if (typeof value !== "string" || !NEW_ID.test(value)) throw new Error("Bad id");
  return value;
}

function cleanName(name: unknown) {
  return typeof name === "string" ? name.trim().slice(0, 80) : "";
}

async function ownHabit(userId: string, habitId: unknown) {
  const [habit] = await db.select().from(habits).where(and(eq(habits.id, id(habitId)), eq(habits.userId, userId)));
  if (!habit) throw new Error("Row not found");
  return habit;
}

// A habit's days in force on a day (lib/days.ts), read in the same query: null means every day.
function daysIn(day: string) {
  return sql<number | null>`(select d.days from habit_days d where d.habit_id = ${habits.id} and d.from_day <= ${day}::date order by d.from_day desc limit 1)`;
}

function onToday(days: number | null, day: string) {
  return days === null || isOnDay(days, day);
}

// The owner's priorities with today's marks, as blocker() wants them.
// A priority that's off today isn't open, so it locks nothing.
function prioritiesOf(rows: { id: string; name: string; priority: number | null; status: Mark | null; days: number | null }[], day: string) {
  return rows
    .filter((r) => r.priority !== null)
    .map((r) => ({ id: r.id, name: r.name, priority: r.priority!, open: r.status === null && onToday(r.days, day) }));
}

function color(value: unknown): number {
  if (!isColor(value)) throw new Error("Unknown color");
  return value;
}

function validPriority(value: unknown) {
  if (value !== null && value !== 1 && value !== 2 && value !== 3) throw new Error("Priority is 1, 2 or 3");
  return value;
}

// Everything a tap on a row needs, in one trip to the database, while the session is checked
// at the same time: the row (found by its id, or by one of its steps), whether it's a routine,
// and its owner's priorities with today's marks. Taps feel slow when each one waits on several trips.
async function rowFor(target: SQL) {
  const day = today();
  const [user, rows] = await Promise.all([
    requireUser(),
    db
      .select({
        id: habits.id,
        userId: habits.userId,
        name: habits.name,
        priority: habits.priority,
        startDay: habits.startDay,
        status: marks.status,
        days: daysIn(day),
        routine: sql<boolean>`exists (select 1 from routine_steps s where s.habit_id = ${habits.id})`,
        target: sql<boolean>`${habits.id} = ${target}`,
      })
      .from(habits)
      .leftJoin(marks, and(eq(marks.habitId, habits.id), eq(marks.day, day)))
      .where(
        and(
          sql`${habits.userId} = (select h2.user_id from habits h2 where h2.id = ${target})`,
          or(sql`${habits.id} = ${target}`, isNotNull(habits.priority)),
        ),
      ),
  ]);
  const habit = rows.find((r) => r.target);
  if (!habit || habit.userId !== user.id) throw new Error("Row not found");
  // Setting a mark waits for the priorities in front of it. Clearing one never does,
  // so nothing can get stuck.
  const waitsFor = blocker(prioritiesOf(rows, day), habit.priority);
  return { user, day, habit, waitsFor, on: onToday(habit.days, day) };
}

function mustBeFree(waitsFor: { name: string } | null) {
  if (waitsFor) throw new Error(`Do ${waitsFor.name} first`);
}

function mustBeOn(on: boolean, name: string) {
  if (!on) throw new Error(`${name} is off today`);
}

// Gives a routine its done mark once every step is ticked today. It never takes a mark away.
// Returned unrun, so it can go in a batch.
function completeRoutine(habitId: string, userId: string, day: string) {
  return db.execute(sql`
    insert into ${marks} (habit_id, user_id, day, status)
    select ${habitId}::uuid, ${userId}, ${day}::date, 'done'
    where exists (select 1 from ${routineSteps} where habit_id = ${habitId}::uuid)
      and not exists (
        select 1 from ${routineSteps} s
        where s.habit_id = ${habitId}::uuid
          and not exists (select 1 from ${stepChecks} c where c.step_id = s.id and c.day = ${day}::date))
    on conflict do nothing`);
}

// ---- Rows ----

// A new habit with everything its form showed, saved in one batch: all of it or nothing, so
// "Tap Save again" can't leave half a habit behind.
// days: the weekdays it's on (lib/days.ts). colorIndex: one of the 20 (lib/palette.ts). priority: moves here from
// whichever habit had it, like setPriority. steps: their names, in order; with any, it's a routine.
export async function addHabit(
  name: string,
  days: number = EVERY_DAY,
  colorIndex: number = NEW_COLOR,
  priority: number | null = null,
  steps: string[] = [],
) {
  const user = await requireUser();
  const clean = cleanName(name);
  if (!clean) return;
  if (!validDays(days)) throw new Error("Pick at least one day");
  const picked = color(colorIndex);
  const place = validPriority(priority);
  if (!Array.isArray(steps)) throw new Error("Steps are a list of names");
  const stepNames = steps.map(cleanName).filter(Boolean).slice(0, MAX_STEPS);
  const day = today();
  const habitId = crypto.randomUUID();
  const [{ top }] = await db.select({ top: max(habits.position) }).from(habits).where(eq(habits.userId, user.id));

  const rest: BatchItem<"pg">[] = [];
  if (days !== EVERY_DAY) rest.push(db.insert(habitDays).values({ habitId, userId: user.id, fromDay: day, days }));
  if (stepNames.length > 0) {
    rest.push(db.insert(routineSteps).values(stepNames.map((step, i) => ({ habitId, userId: user.id, name: step, position: i }))));
  }
  if (place !== null) {
    const hadIt = and(eq(habits.userId, user.id), eq(habits.priority, place), ne(habits.id, habitId));
    rest.push(db.update(habits).set({ priority: null }).where(hadIt));
  }
  await db.batch([
    db.insert(habits).values({ id: habitId, userId: user.id, name: clean, position: (top ?? -1) + 1, priority: place, startDay: day, color: picked }),
    ...rest,
  ]);
  refresh();
}

// The Habits page's order after a drag: every one of the owner's habits, top to bottom.
// A habit whose color was never picked takes it from its place in the list (lib/palette.ts):
// its color is written down as it is now, so moving a habit never repaints it.
export async function reorderHabits(ids: string[]) {
  const user = await requireUser();
  if (!Array.isArray(ids) || ids.length > 500) throw new Error("Not found");
  const order = ids.map(id);
  const mine = await db
    .select({ id: habits.id, color: habits.color, position: habits.position })
    .from(habits)
    .where(eq(habits.userId, user.id));
  const was = new Map(mine.map((h) => [h.id, h]));
  if (order.length !== mine.length || new Set(order).size !== order.length || !order.every((h) => was.has(h))) {
    throw new Error("The list changed"); // the page shows "Didn't save" and reloads the list
  }
  if (order.length === 0) return;
  const rows = sql.join(
    order.map((h, i) => {
      const { color, position } = was.get(h)!;
      return sql`(${h}::uuid, ${i}::int, ${colorIndex(color, position)}::int)`;
    }),
    sql`, `,
  );
  await db.execute(sql`
    update ${habits} set position = v.pos, color = v.color
    from (values ${rows}) as v(id, pos, color)
    where ${habits.id} = v.id and ${habits.userId} = ${user.id}`);
  refresh();
}

// New days start tomorrow, so a day that's still open can't be turned into a day off to dodge its ✗.
// On the day a habit is added there's nothing to dodge yet: the change starts today.
export async function setHabitDays(habitId: string, days: number) {
  const user = await requireUser();
  if (!validDays(days)) throw new Error("Pick at least one day");
  const habit = await ownHabit(user.id, habitId);
  const day = today();
  const fromDay = habit.startDay >= day ? day : addDays(day, 1);
  await db
    .insert(habitDays)
    .values({ habitId: habit.id, userId: user.id, fromDay, days })
    .onConflictDoUpdate({ target: [habitDays.habitId, habitDays.fromDay], set: { days } });
  refresh();
}

export async function setHabitColor(habitId: string, colorIndex: number) {
  const user = await requireUser();
  const picked = color(colorIndex);
  const habit = await ownHabit(user.id, habitId);
  await db.update(habits).set({ color: picked }).where(eq(habits.id, habit.id));
  refresh();
}

export async function renameHabit(habitId: string, name: string) {
  const user = await requireUser();
  const habit = await ownHabit(user.id, habitId);
  const clean = cleanName(name);
  if (!clean) return;
  await db.update(habits).set({ name: clean }).where(eq(habits.id, habit.id));
  refresh();
}

export async function deleteHabit(habitId: string) {
  const user = await requireUser();
  const habit = await ownHabit(user.id, habitId);
  await db.delete(habits).where(eq(habits.id, habit.id));
  refresh();
}

// 1, 2 or 3 moves here from whichever row had it. null makes it an ordinary row again.
export async function setPriority(habitId: string, priority: number | null) {
  const user = await requireUser();
  validPriority(priority);
  const habit = await ownHabit(user.id, habitId);
  if (priority === null) {
    await db.update(habits).set({ priority: null }).where(eq(habits.id, habit.id));
  } else {
    await db.batch([
      db.update(habits).set({ priority: null }).where(and(eq(habits.userId, user.id), eq(habits.priority, priority))),
      db.update(habits).set({ priority }).where(eq(habits.id, habit.id)),
    ]);
  }
  refresh();
}

// ---- Today's marks ----

// "done" ticks a row. null clears today's mark, whatever it was (a token used today comes back).
export async function markToday(habitId: string, mark: "done" | null) {
  if (mark !== "done" && mark !== null) throw new Error("Unknown mark");
  const { user, day, habit, waitsFor, on } = await rowFor(sql`${id(habitId)}::uuid`);
  if (mark === null) {
    await db.batch([
      db.delete(marks).where(and(eq(marks.habitId, habit.id), eq(marks.day, day))),
      // A routine whose steps are all ticked goes back to done once its skip is cleared.
      completeRoutine(habit.id, user.id, day),
    ]);
  } else {
    if (habit.routine) throw new Error("A routine is done by ticking its steps");
    mustBeOn(on, habit.name);
    mustBeFree(waitsFor);
    await db
      .insert(marks)
      .values({ habitId: habit.id, userId: user.id, day, status: "done" })
      .onConflictDoUpdate({ target: [marks.habitId, marks.day], set: { status: "done" } });
  }
  refresh();
}

// A skip keeps the streak. My mistake spends a token; when it can't (no token, or yesterday
// was one too), the day is marked ✗ instead, so a stuck priority still unlocks the next one.
export async function skipToday(habitId: string, reason: "sick" | "travel" | "mistake") {
  if (reason !== "sick" && reason !== "travel" && reason !== "mistake") throw new Error("Unknown reason");
  const { user, day, habit, waitsFor, on } = await rowFor(sql`${id(habitId)}::uuid`);
  mustBeOn(on, habit.name);
  mustBeFree(waitsFor);
  let status: Mark = reason;
  if (reason === "mistake") {
    const [rows, plan] = await Promise.all([
      db.select({ day: marks.day, status: marks.status }).from(marks).where(eq(marks.habitId, habit.id)),
      db.select({ fromDay: habitDays.fromDay, days: habitDays.days }).from(habitDays).where(eq(habitDays.habitId, habit.id)),
    ]);
    const { canMistake } = replay(habit.startDay, day, new Map(rows.map((r) => [r.day, r.status])), onDays(plan));
    if (!canMistake) status = "fail";
  }
  await db
    .insert(marks)
    .values({ habitId: habit.id, userId: user.id, day, status })
    .onConflictDoUpdate({ target: [marks.habitId, marks.day], set: { status } });
  refresh();
}

// After a Sick or Travel skip: the same skip for every row still open today. Marks already there
// stay, and habits that are off today are left alone.
export async function skipRest(reason: "sick" | "travel") {
  if (reason !== "sick" && reason !== "travel") throw new Error("Unknown reason");
  const user = await requireUser();
  const day = today();
  const bit = dayBit(day);
  await db.execute(sql`
    insert into ${marks} (habit_id, user_id, day, status)
    select id, user_id, ${day}::date, ${reason} from ${habits}
    where user_id = ${user.id} and (coalesce(${daysIn(day)}, ${EVERY_DAY}) & ${bit}) <> 0
    on conflict do nothing`);
  refresh();
}

// ---- Routine steps ----

export async function checkStep(stepId: string, checked: boolean) {
  const step = id(stepId);
  const { user, day, habit, waitsFor, on } = await rowFor(sql`(select habit_id from routine_steps where id = ${step}::uuid)`);
  if (checked) {
    mustBeOn(on, habit.name);
    mustBeFree(waitsFor);
    await db.batch([
      db.insert(stepChecks).values({ stepId: step, userId: user.id, day }).onConflictDoNothing(),
      completeRoutine(habit.id, user.id, day),
    ]);
  } else {
    await db.batch([
      db.delete(stepChecks).where(and(eq(stepChecks.stepId, step), eq(stepChecks.day, day))),
      // Not every step is ticked any more, so the routine is open again. A skip stays.
      db.delete(marks).where(and(eq(marks.habitId, habit.id), eq(marks.day, day), eq(marks.status, "done"))),
    ]);
  }
  refresh();
}

// A new step doesn't take away a ✓ the routine already has today.
export async function addStep(habitId: string, name: string, stepId: string) {
  const user = await requireUser();
  const fresh = newId(stepId);
  const habit = await ownHabit(user.id, habitId);
  const clean = cleanName(name);
  if (!clean) return;
  const [{ n, top }] = await db
    .select({ n: count(), top: max(routineSteps.position) })
    .from(routineSteps)
    .where(eq(routineSteps.habitId, habit.id));
  if (n >= MAX_STEPS) return;
  await db.insert(routineSteps).values({ id: fresh, habitId: habit.id, userId: user.id, name: clean, position: (top ?? -1) + 1 });
  refresh();
}

export async function removeStep(stepId: string) {
  const user = await requireUser();
  const [step] = await db
    .delete(routineSteps)
    .where(and(eq(routineSteps.id, id(stepId)), eq(routineSteps.userId, user.id)))
    .returning({ habitId: routineSteps.habitId });
  // The steps left may all be ticked already.
  if (step) await completeRoutine(step.habitId, user.id, today());
  refresh();
}

// ---- Today's musts and don'ts ----

// Text that matches a row's name links that row: its tick shows in both places.
// Anything else is a task just for today.
export async function addItem(kind: ItemKind, text: string, itemId: string) {
  const user = await requireUser();
  const fresh = newId(itemId);
  if (!ITEM_KINDS.includes(kind)) throw new Error("Unknown list");
  const clean = cleanName(text);
  if (!clean) return;
  const day = today();
  const [existing, [row]] = await Promise.all([
    db
      .select({ habitId: dayItems.habitId })
      .from(dayItems)
      .where(and(eq(dayItems.userId, user.id), eq(dayItems.day, day), eq(dayItems.kind, kind))),
    db
      .select({ id: habits.id })
      .from(habits)
      .where(and(eq(habits.userId, user.id), sql`lower(${habits.name}) = lower(${clean})`))
      .limit(1),
  ]);
  if (existing.length >= MAX_ITEMS) return;
  if (row && existing.some((e) => e.habitId === row.id)) return; // already on this list
  await db.insert(dayItems).values({ id: fresh, userId: user.id, day, kind, habitId: row?.id ?? null, name: clean });
  refresh();
}

// Only for a task just for today. A linked row is ticked with markToday.
export async function checkItem(itemId: string, done: boolean) {
  const item = id(itemId);
  const day = today();
  const [user, [row], priorities] = await Promise.all([
    requireUser(),
    db.select().from(dayItems).where(eq(dayItems.id, item)),
    db
      .select({ id: habits.id, name: habits.name, priority: habits.priority, status: marks.status, days: daysIn(day) })
      .from(habits)
      .leftJoin(marks, and(eq(marks.habitId, habits.id), eq(marks.day, day)))
      .where(and(sql`${habits.userId} = (select d.user_id from day_items d where d.id = ${item}::uuid)`, isNotNull(habits.priority))),
  ]);
  if (!row || row.userId !== user.id || row.habitId) throw new Error("Not found");
  if (row.day !== day) throw new Error("Only today can change");
  if (done) mustBeFree(blocker(prioritiesOf(priorities, day), null));
  await db.update(dayItems).set({ done: done === true }).where(eq(dayItems.id, row.id));
  refresh();
}

export async function removeItem(itemId: string) {
  const user = await requireUser();
  await db.delete(dayItems).where(and(eq(dayItems.id, id(itemId)), eq(dayItems.userId, user.id)));
  refresh();
}

// ---- This week ----

export async function addGoal(name: string, goalId: string) {
  const user = await requireUser();
  const fresh = newId(goalId);
  const clean = cleanName(name);
  if (!clean) return;
  const week = mondayOf(today());
  const [{ n }] = await db
    .select({ n: count() })
    .from(weekGoals)
    .where(and(eq(weekGoals.userId, user.id), eq(weekGoals.weekStart, week)));
  if (n >= MAX_ITEMS) return;
  await db.insert(weekGoals).values({ id: fresh, userId: user.id, weekStart: week, name: clean });
  refresh();
}

export async function checkGoal(goalId: string, done: boolean) {
  const user = await requireUser();
  await db
    .update(weekGoals)
    .set({ done: done === true })
    .where(and(eq(weekGoals.id, id(goalId)), eq(weekGoals.userId, user.id), eq(weekGoals.weekStart, mondayOf(today()))));
  refresh();
}

export async function removeGoal(goalId: string) {
  const user = await requireUser();
  await db.delete(weekGoals).where(and(eq(weekGoals.id, id(goalId)), eq(weekGoals.userId, user.id)));
  refresh();
}

// ---- Important dates ----

export async function addDate(name: string, day: string, yearly: boolean, dateId: string) {
  const user = await requireUser();
  const fresh = newId(dateId);
  const clean = cleanName(name);
  if (!clean || !isDay(day)) return;
  await db.insert(importantDates).values({ id: fresh, userId: user.id, name: clean, day, yearly: yearly === true });
  refresh();
}

export async function updateDate(dateId: string, name: string, day: string, yearly: boolean) {
  const user = await requireUser();
  const clean = cleanName(name);
  if (!clean || !isDay(day)) throw new Error("A date needs a name and a day");
  await db
    .update(importantDates)
    .set({ name: clean, day, yearly: yearly === true })
    .where(and(eq(importantDates.id, id(dateId)), eq(importantDates.userId, user.id)));
  refresh();
}

export async function removeDate(dateId: string) {
  const user = await requireUser();
  await db.delete(importantDates).where(and(eq(importantDates.id, id(dateId)), eq(importantDates.userId, user.id)));
  refresh();
}
