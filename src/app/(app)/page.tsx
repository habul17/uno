import { and, asc, eq } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/db";
import { dayItems, habits, importantDates, marks, routineSteps, stepChecks, weekGoals, type Mark } from "@/db/schema";
import { ComingUp } from "@/components/ComingUp";
import { SignOut } from "@/components/SignOut";
import { Today, type TodayRow } from "@/components/Today";
import { Week } from "@/components/Week";
import { CODE } from "@/lib/cells";
import { addDays, daysFrom, mondayOf, nextOccurrence, today, TZ, weekLabel } from "@/lib/day";
import { requireUser } from "@/lib/session";
import { replay } from "@/lib/streak";

const SOON = 7; // days ahead that an important date shows on this page

export default async function Home() {
  const user = await requireUser();
  const day = today();
  const week = mondayOf(day);

  const [list, allMarks, steps, checks, items, goals, dates] = await Promise.all([
    db.select().from(habits).where(eq(habits.userId, user.id)).orderBy(asc(habits.position), asc(habits.createdAt)),
    db.select({ habitId: marks.habitId, day: marks.day, status: marks.status }).from(marks).where(eq(marks.userId, user.id)),
    db
      .select({ id: routineSteps.id, habitId: routineSteps.habitId, name: routineSteps.name })
      .from(routineSteps)
      .where(eq(routineSteps.userId, user.id))
      .orderBy(asc(routineSteps.position), asc(routineSteps.createdAt)),
    db.select({ stepId: stepChecks.stepId }).from(stepChecks).where(and(eq(stepChecks.userId, user.id), eq(stepChecks.day, day))),
    db
      .select({ id: dayItems.id, kind: dayItems.kind, habitId: dayItems.habitId, name: dayItems.name, done: dayItems.done })
      .from(dayItems)
      .where(and(eq(dayItems.userId, user.id), eq(dayItems.day, day)))
      .orderBy(asc(dayItems.createdAt)),
    db
      .select({ id: weekGoals.id, name: weekGoals.name, done: weekGoals.done })
      .from(weekGoals)
      .where(and(eq(weekGoals.userId, user.id), eq(weekGoals.weekStart, week)))
      .orderBy(asc(weekGoals.createdAt)),
    db.select().from(importantDates).where(eq(importantDates.userId, user.id)),
  ]);

  const byHabit = new Map<string, Map<string, Mark>>();
  for (const m of allMarks) {
    if (!byHabit.has(m.habitId)) byHabit.set(m.habitId, new Map());
    byHabit.get(m.habitId)!.set(m.day, m.status);
  }
  const stepsBy = new Map<string, { id: string; name: string }[]>();
  for (const s of steps) {
    if (!stepsBy.has(s.habitId)) stepsBy.set(s.habitId, []);
    stepsBy.get(s.habitId)!.push({ id: s.id, name: s.name });
  }

  // Priorities 1, 2, 3 at the top, then the rest in the order they were added.
  const ordered = [...list].sort((a, b) => (a.priority ?? 9) - (b.priority ?? 9));

  // Columns: today first, then every older day back to the oldest row's first day.
  const first = list.reduce((min, h) => (h.startDay < min ? h.startDay : min), day);
  const days = Array.from({ length: daysFrom(first, day) + 1 }, (_, i) => addDays(day, -i));

  const rows: TodayRow[] = ordered.map((h) => {
    const r = replay(h.startDay, day, byHabit.get(h.id) ?? new Map());
    // One letter per column, today first. Days before the row existed stay blank.
    const cells = days.map((d) => (d < h.startDay ? " " : CODE[r.cells[daysFrom(h.startDay, d)] ?? "open"])).join("");
    return {
      id: h.id,
      name: h.name,
      priority: h.priority,
      cells,
      steps: stepsBy.get(h.id) ?? [],
      canMistake: r.canMistake,
      tokens: r.tokensBefore,
    };
  });

  const soon = dates
    .map((d) => ({ id: d.id, name: d.name, next: nextOccurrence(d.day, d.yearly, day) }))
    .filter((d): d is { id: string; name: string; next: string } => d.next !== null && daysFrom(day, d.next) <= SOON)
    .map((d) => ({ id: d.id, name: d.name, inDays: daysFrom(day, d.next) }))
    .sort((a, b) => a.inDays - b.inDays);

  // The "hold to skip" hint goes once a skip has been used.
  const hint = !allMarks.some((m) => m.status !== "done");

  return (
    <>
      <h1 className="sr">Uno</h1>
      <Week label={weekLabel(week)} goals={goals} />
      {soon.length > 0 && <ComingUp dates={soon} />}
      <Today today={day} tz={TZ} days={days} rows={rows} checked={checks.map((c) => c.stepId)} items={items} hint={hint} />
      <footer className="foot">
        <Link href="/dates" className="lnk">
          Dates
        </Link>
        <SignOut />
      </footer>
    </>
  );
}
