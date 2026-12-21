import { and, asc, eq, isNotNull, ne } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { habits, marks, routineSteps } from "@/db/schema";
import { DeleteRow } from "@/components/DeleteRow";
import { PriorityPicker } from "@/components/PriorityPicker";
import { RowName } from "@/components/RowName";
import { StepsEditor } from "@/components/StepsEditor";
import { describe } from "@/lib/cells";
import { CODE } from "@/lib/cells";
import { dayOfMonth, shortDate, today } from "@/lib/day";
import { requireUser } from "@/lib/session";
import { monthDays, monthPercent } from "@/lib/stats";
import { MAX_TOKENS, replay, type Cell } from "@/lib/streak";

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

function calClass(cell: Cell | null): string {
  if (cell === null) return "n";
  if (cell === "done") return "d";
  if (cell === "sick" || cell === "travel" || cell === "mistake") return "s";
  if (cell === "open") return "o";
  return "x";
}

export default async function RowPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [habit] = await db.select().from(habits).where(and(eq(habits.id, id), eq(habits.userId, user.id)));
  if (!habit) notFound();

  const day = today();
  const [rowMarks, steps, others] = await Promise.all([
    db.select({ day: marks.day, status: marks.status }).from(marks).where(eq(marks.habitId, habit.id)),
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

  const r = replay(habit.startDay, day, new Map(rowMarks.map((m) => [m.day, m.status])));
  const month = monthDays(habit.startDay, day, r.cells);
  const percent = monthPercent(month);
  const offset = (new Date(`${month[0].day}T00:00:00Z`).getUTCDay() + 6) % 7; // Monday first
  const monthName = new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", timeZone: "UTC" });
  const taken = Object.fromEntries(others.map((o) => [o.priority!, o.name]));

  return (
    <>
      <div>
        <Link href="/" className="lnk">
          ← Back
        </Link>
      </div>
      <h1>{habit.name}</h1>

      <section className="stats" aria-label="Stats">
        <div className="stat">
          <b>{r.streak}</b>
          <span>day streak</span>
        </div>
        <div className="stat">
          <b>{r.best}</b>
          <span>best streak</span>
        </div>
        <div className="stat">
          <b>
            {r.tokens} of {MAX_TOKENS}
          </b>
          <span>tokens</span>
        </div>
        <div className="stat">
          <b>{percent === null ? "–" : `${percent}%`}</b>
          <span>done this month</span>
        </div>
      </section>

      <section className="col" style={{ gap: 12 }} aria-label={`${monthName} calendar`}>
        <h2>{monthName}</h2>
        <div className="cal">
          {WEEKDAYS.map((w, i) => (
            <span key={i} className="wd" aria-hidden="true">
              {w}
            </span>
          ))}
          {Array.from({ length: offset }, (_, i) => (
            <span key={`pad-${i}`} />
          ))}
          {month.map(({ day: d, cell }) => (
            <span
              key={d}
              className={`cd ${calClass(cell)}${d === day ? " now" : ""}`}
              title={`${shortDate(d)}: ${cell ? describe(CODE[cell]) : d > day ? "still to come" : "before this row"}`}
            >
              {dayOfMonth(d)}
            </span>
          ))}
        </div>
      </section>

      <section className="col" style={{ gap: 12 }}>
        <h2>Edit</h2>
        <RowName id={habit.id} name={habit.name} />
        <PriorityPicker id={habit.id} value={habit.priority} taken={taken} />
        <StepsEditor habitId={habit.id} steps={steps} />
        <DeleteRow id={habit.id} />
      </section>
    </>
  );
}
