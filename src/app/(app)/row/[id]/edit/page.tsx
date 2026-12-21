import { and, asc, eq, isNotNull, ne } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { habitDays, habits, routineSteps } from "@/db/schema";
import { DeleteRow } from "@/components/DeleteRow";
import { ColorEdit, DaysEdit } from "@/components/HabitEdits";
import { PriorityPicker } from "@/components/PriorityPicker";
import { RowName } from "@/components/RowName";
import { StepsEditor } from "@/components/StepsEditor";
import { TopBar } from "@/components/TopBar";
import { today } from "@/lib/day";
import { daysOn } from "@/lib/days";
import { colorIndex, habitColor, hue } from "@/lib/palette";
import { requireUser } from "@/lib/session";

// The pencil on a habit's page: everything about it that can change. Each change saves at once.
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
  const note = habit.startDay >= today() ? "Changes start today." : "Changes start tomorrow.";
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
          <DaysEdit id={habit.id} value={days} note={note} />
        </section>
        <section className="col" style={{ gap: 8 }} aria-label="Color">
          <h2>Color</h2>
          <ColorEdit id={habit.id} value={colorIndex(habit.color, habit.position)} />
        </section>
        <PriorityPicker id={habit.id} value={habit.priority} taken={taken} />
        <StepsEditor habitId={habit.id} steps={steps} />
        <DeleteRow id={habit.id} />
      </div>
    </>
  );
}
