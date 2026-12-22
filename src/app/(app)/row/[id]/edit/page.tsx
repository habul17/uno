import { and, asc, eq, isNotNull, ne } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { habitDays, habits, routineSteps } from "@/db/schema";
import { DeleteRow } from "@/components/DeleteRow";
import { ColorEdit, DaysEdit, PriorityEdit, StepsEdit } from "@/components/HabitEdits";
import { RowName } from "@/components/RowName";
import { TopBar } from "@/components/TopBar";
import { daysOn } from "@/lib/days";
import { colorIndex, habitColor, hue } from "@/lib/palette";
import { requireUser } from "@/lib/session";

// The pencil on a habit's page: everything about it that can change. Each change saves at once.
// A change to the days of a habit older than today starts tomorrow (actions.ts, setHabitDays).
export default async function EditHabitPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [habit] = await db.select().from(habits).where(and(eq(habits.id, id), eq(habits.userId, user.id)));
  if (!habit) notFound();

  const [plan, steps, others] = await Promise.all([
    db.select({ fromDay: habitDays.fromDay, days: habitDays.days }).from(habitDays).where(eq(habitDays.habitId, habit.id)),
    db
      .select({ id: routineSteps.id, name: routineSteps.name })
      .from(routineSteps)
      .where(eq(routineSteps.habitId, habit.id))
      .orderBy(asc(routineSteps.position), asc(routineSteps.createdAt)),
    db
      .select({ name: habits.name, priority: habits.priority })
      .from(habits)
      .where(and(eq(habits.userId, user.id), isNotNull(habits.priority), ne(habits.id, habit.id))),
  ]);
  // The days shown are the newest plan, including a change that starts tomorrow.
  const days = daysOn(plan, "9999-12-31");
  const taken = Object.fromEntries(others.map((o) => [o.priority!, o.name]));

  return (
    <>
      <TopBar title="Edit habit" back={{ href: `/row/${habit.id}`, label: `Back to ${habit.name}` }} />
      <div className="body form" style={hue(habitColor(habit.color, habit.position))}>
        <section className="col" style={{ gap: 8 }} aria-label="Name">
          <h2>Name</h2>
          <RowName id={habit.id} name={habit.name} />
        </section>
        <section className="col" style={{ gap: 8 }} aria-label="Days">
          <h2>Days</h2>
          <DaysEdit id={habit.id} value={days} />
        </section>
        <section className="col" style={{ gap: 8 }} aria-label="Color">
          <h2>Color</h2>
          <ColorEdit id={habit.id} value={colorIndex(habit.color, habit.position)} />
        </section>
        <section className="col" style={{ gap: 8 }} aria-label="Priority">
          <h2>Priority</h2>
          <PriorityEdit id={habit.id} value={habit.priority} taken={taken} />
        </section>
        <section className="col" style={{ gap: 8 }} aria-label="Steps">
          <h2>Steps</h2>
          <StepsEdit id={habit.id} steps={steps} />
        </section>
        <DeleteRow id={habit.id} name={habit.name} />
      </div>
    </>
  );
}
