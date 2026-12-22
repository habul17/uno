import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { dayItems, habitDays, habits, importantDates, marks, routineSteps, stepChecks, weekGoals, type Mark } from "@/db/schema";
import type { BoardItem, BoardRow } from "@/components/Board";
import { CODE } from "./cells";
import { addDays, daysFrom, mondayOf, nextOccurrence, today } from "./day";
import { onDays, type DayPlan } from "./days";
import { habitColor } from "./palette";
import { replay } from "./streak";

const SOON = 7; // days ahead that an important date shows on the Today page
const MIN_DAYS = 10; // the grid always shows this many days, so the cards fill the screen

// Everything the Today page and the Habits page show, read in one go (the queries run side by side).
export async function loadBoard(userId: string) {
  const day = today();
  const week = mondayOf(day);

  const [list, allMarks, steps, checks, items, goals, dates, plans] = await Promise.all([
    db.select().from(habits).where(eq(habits.userId, userId)).orderBy(asc(habits.position), asc(habits.createdAt)),
    db.select({ habitId: marks.habitId, day: marks.day, status: marks.status }).from(marks).where(eq(marks.userId, userId)),
    db
      .select({ id: routineSteps.id, habitId: routineSteps.habitId, name: routineSteps.name })
      .from(routineSteps)
      .where(eq(routineSteps.userId, userId))
      .orderBy(asc(routineSteps.position), asc(routineSteps.createdAt)),
    db.select({ stepId: stepChecks.stepId }).from(stepChecks).where(and(eq(stepChecks.userId, userId), eq(stepChecks.day, day))),
    db
      .select({ id: dayItems.id, kind: dayItems.kind, habitId: dayItems.habitId, name: dayItems.name, done: dayItems.done })
      .from(dayItems)
      .where(and(eq(dayItems.userId, userId), eq(dayItems.day, day)))
      .orderBy(asc(dayItems.createdAt)),
    db
      .select({ id: weekGoals.id, name: weekGoals.name, done: weekGoals.done })
      .from(weekGoals)
      .where(and(eq(weekGoals.userId, userId), eq(weekGoals.weekStart, week)))
      .orderBy(asc(weekGoals.createdAt)),
    db.select().from(importantDates).where(eq(importantDates.userId, userId)),
    db.select({ habitId: habitDays.habitId, fromDay: habitDays.fromDay, days: habitDays.days }).from(habitDays).where(eq(habitDays.userId, userId)),
  ]);

  const byHabit = new Map<string, Map<string, Mark>>();
  for (const m of allMarks) {
    if (!byHabit.has(m.habitId)) byHabit.set(m.habitId, new Map());
    byHabit.get(m.habitId)!.set(m.day, m.status);
  }
  const planBy = new Map<string, DayPlan[]>();
  for (const p of plans) {
    if (!planBy.has(p.habitId)) planBy.set(p.habitId, []);
    planBy.get(p.habitId)!.push({ fromDay: p.fromDay, days: p.days });
  }
  const stepsBy = new Map<string, { id: string; name: string }[]>();
  for (const s of steps) {
    if (!stepsBy.has(s.habitId)) stepsBy.set(s.habitId, []);
    stepsBy.get(s.habitId)!.push({ id: s.id, name: s.name });
  }

  // The owner's order, like Loop: a drag on the Habits page sets it, and a new habit goes last.
  const ordered = list;

  // Columns: today first, then every older day back to the oldest habit's first day.
  const first = list.reduce((min, h) => (h.startDay < min ? h.startDay : min), addDays(day, 1 - MIN_DAYS));
  const days = Array.from({ length: daysFrom(first, day) + 1 }, (_, i) => addDays(day, -i));

  const rows: BoardRow[] = ordered.map((h) => {
    const marksOf = byHabit.get(h.id) ?? new Map<string, Mark>();
    const isOn = onDays(planBy.get(h.id) ?? []);
    const r = replay(h.startDay, day, marksOf, isOn);
    // The same rules again as if today were ✓, so a tap knows at once whether it reaches a
    // streak milestone and earns a token (the celebration, lib/moments.ts).
    const ifDone = replay(h.startDay, day, new Map([...marksOf, [day, "done" as Mark]]), isOn);
    // One letter per column, today first. Days before the habit existed are " " (shown as ✕, like Loop).
    const cells = days.map((d) => (d < h.startDay ? " " : CODE[r.cells[daysFrom(h.startDay, d)] ?? "open"])).join("");
    return {
      id: h.id,
      name: h.name,
      priority: h.priority,
      color: habitColor(h.color, h.position),
      score: r.scoreBefore,
      cells,
      steps: stepsBy.get(h.id) ?? [],
      canMistake: r.canMistake,
      tokens: r.tokensBefore,
      streakIfDone: ifDone.streak,
      tokenIfDone: ifDone.tokens > ifDone.tokensBefore,
    };
  });

  const soon = dates
    .map((d) => ({ id: d.id, name: d.name, next: nextOccurrence(d.day, d.yearly, day) }))
    .filter((d): d is { id: string; name: string; next: string } => d.next !== null && daysFrom(day, d.next) <= SOON)
    .map((d) => ({ id: d.id, name: d.name, inDays: daysFrom(day, d.next) }))
    .sort((a, b) => a.inDays - b.inDays);

  return {
    day,
    week,
    days,
    rows,
    checked: checks.map((c) => c.stepId),
    items: items as BoardItem[],
    goals,
    soon,
  };
}
