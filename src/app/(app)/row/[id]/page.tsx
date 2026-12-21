import { and, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { habitDays, habits, marks } from "@/db/schema";
import { TopBar } from "@/components/TopBar";
import { Ring } from "@/components/ui";
import { CODE, describe } from "@/lib/cells";
import { dayOfMonth, monthShort, shortDate, today } from "@/lib/day";
import { DAY_LETTERS, daysLabel, daysOn, onDays } from "@/lib/days";
import { habitColor, hue } from "@/lib/palette";
import { requireUser } from "@/lib/session";
import { bestRuns, calendarWeeks, monthDays, monthPercent, streakRuns } from "@/lib/stats";
import { MAX_TOKENS, replay, type Cell } from "@/lib/streak";

// A square of the calendar, like Loop's full grid: done in the habit's color, skipped in a dim one,
// ✕ in grey, today's outline while it's open, a faint square for a day off or a day before the habit,
// and nothing for a day still to come.
function square(cell: Cell | null, future: boolean): string {
  if (future) return "f";
  if (cell === "done") return "d";
  if (cell === "sick" || cell === "travel" || cell === "mistake") return "s";
  if (cell === "fail" || cell === "miss") return "x";
  if (cell === "open") return "o";
  return "n";
}

// A habit's page, like Loop's: Overview, Calendar and Best streaks, each on its own card.
// The pencil opens everything that can change.
export default async function HabitPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [habit] = await db.select().from(habits).where(and(eq(habits.id, id), eq(habits.userId, user.id)));
  if (!habit) notFound();

  const day = today();
  const [rowMarks, plan] = await Promise.all([
    db.select({ day: marks.day, status: marks.status }).from(marks).where(eq(marks.habitId, habit.id)),
    db.select({ fromDay: habitDays.fromDay, days: habitDays.days }).from(habitDays).where(eq(habitDays.habitId, habit.id)),
  ]);

  const r = replay(habit.startDay, day, new Map(rowMarks.map((m) => [m.day, m.status])), onDays(plan));
  const percent = monthPercent(monthDays(habit.startDay, day, r.cells));
  const weeks = calendarWeeks(habit.startDay, day, r.cells);
  const runs = bestRuns(streakRuns(habit.startDay, r.cells));
  const longest = runs[0]?.length ?? 1;

  return (
    <>
      <TopBar title={habit.name} back={{ href: "/habits", label: "Back to Habits" }}>
        <Link href={`/row/${habit.id}/edit`} className="ic" aria-label="Edit habit">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-4-4L4 16v4z" />
            <path d="M13.5 6.5l4 4" />
          </svg>
        </Link>
      </TopBar>
      <div className="cards" style={hue(habitColor(habit.color, habit.position))}>
        <section className="card" aria-label="Overview">
          <h2>Overview</h2>
          <div className="ov">
            <Ring score={r.score} size={52} width={6} />
            <div>
              <b>{Math.round(r.score * 100)}%</b>
              <span>Strength</span>
            </div>
            <p className="mu">{daysLabel(daysOn(plan, day))}</p>
          </div>
          <div className="nums">
            <div>
              <b>{r.streak}</b>
              <span>Day streak</span>
            </div>
            <div>
              <b>{r.best}</b>
              <span>Best streak</span>
            </div>
            <div>
              <b>
                {r.tokens} of {MAX_TOKENS}
              </b>
              <span>Tokens</span>
            </div>
            <div>
              <b>{percent === null ? "–" : `${percent}%`}</b>
              <span>This month</span>
            </div>
          </div>
        </section>

        <section className="card" aria-label="Calendar">
          <h2>Calendar</h2>
          <div className="hist">
            {/* Newest week first, laid out right to left: the card opens on this week, and older weeks scroll in from the left. */}
            <div className="hist-scroll" role="img" aria-label={`Calendar: ${r.cells.filter((c) => c === "done").length} days done since ${shortDate(habit.startDay)}`}>
              {[...weeks].reverse().map((week) => {
                const first = week.find((d) => dayOfMonth(d.day) === 1);
                return (
                  <div className="wk" key={week[0].day}>
                    <span className="mo">{first ? monthShort(first.day) : ""}</span>
                    {week.map((d) => (
                      <span
                        key={d.day}
                        className={`sq ${square(d.cell, d.day > day)}`}
                        title={`${shortDate(d.day)}: ${d.cell ? describe(CODE[d.cell]) : d.day > day ? "still to come" : "before this habit"}`}
                      />
                    ))}
                  </div>
                );
              })}
            </div>
            <div className="wd" aria-hidden="true">
              <span className="mo" />
              {DAY_LETTERS.map((l, i) => (
                <span key={i}>{l}</span>
              ))}
            </div>
          </div>
        </section>

        <section className="card" aria-label="Best streaks">
          <h2>Best streaks</h2>
          {runs.length === 0 ? (
            <p className="mu">Your first ✓ starts one.</p>
          ) : (
            <ul className="runs">
              {runs.map((run) => (
                <li key={run.start}>
                  <span className="mu">{shortDate(run.start)}</span>
                  <span className="track">
                    <span className="fill" style={{ width: `${Math.max(14, (run.length / longest) * 100)}%` }}>
                      {run.length}
                    </span>
                  </span>
                  <span className="mu">{shortDate(run.end)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
