import { eq } from "drizzle-orm";
import { db } from "@/db";
import { importantDates } from "@/db/schema";
import { DateForm } from "@/components/DateForm";
import { DateList } from "@/components/DateList";
import { TopBar } from "@/components/TopBar";
import { daysFrom, inDays, nextOccurrence, shortDate, today } from "@/lib/day";
import { requireUser } from "@/lib/session";

// Important dates: add one, and the list, soonest first. Each shows on Today for the 7 days before it.
export default async function DatesPage() {
  const user = await requireUser();
  const day = today();
  const rows = await db.select().from(importantDates).where(eq(importantDates.userId, user.id));

  // Soonest first. One-time dates that have passed go to the end.
  const list = rows
    .map((d) => {
      const next = nextOccurrence(d.day, d.yearly, day);
      const date = d.yearly ? shortDate(d.day) : `${shortDate(d.day)}, ${d.day.slice(0, 4)}`;
      return { id: d.id, name: d.name, sort: next ?? "9999", when: next ? `${date} · ${inDays(daysFrom(day, next))}` : `${date} · passed` };
    })
    .sort((a, b) => a.sort.localeCompare(b.sort))
    .map(({ id, name, when }) => ({ id, name, when }));

  return (
    <>
      <TopBar title="Dates" back={{ href: "/", label: "Back to Today" }} />
      <div className="body">
        <section className="col" style={{ gap: 8 }} aria-label="Add a date">
          <h2>Add a date</h2>
          <DateForm today={day} />
        </section>
        {list.length > 0 && (
          <section className="col" style={{ gap: 8 }} aria-label="Your dates">
            <h2>Your dates</h2>
            <DateList dates={list} />
          </section>
        )}
      </div>
    </>
  );
}
