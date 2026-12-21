import { eq } from "drizzle-orm";
import { db } from "@/db";
import { importantDates } from "@/db/schema";
import { DateForm } from "@/components/DateForm";
import { DateList } from "@/components/DateList";
import { TopBar } from "@/components/TopBar";
import { daysFrom, inDays, nextOccurrence, shortDate, today } from "@/lib/day";
import { requireUser } from "@/lib/session";

// Important dates: one card to add a date, one with the list.
export default async function DatesPage() {
  const user = await requireUser();
  const day = today();
  const rows = await db.select().from(importantDates).where(eq(importantDates.userId, user.id));

  // Soonest first. One-time dates that have passed go to the end.
  const list = rows
    .map((d) => {
      const next = nextOccurrence(d.day, d.yearly, day);
      const when = d.yearly ? `${shortDate(d.day)} · every year` : `${shortDate(d.day)}, ${d.day.slice(0, 4)}`;
      return { id: d.id, name: d.name, sort: next ?? "9999", note: next ? `${when} · ${inDays(daysFrom(day, next))}` : `${when} · passed` };
    })
    .sort((a, b) => a.sort.localeCompare(b.sort))
    .map(({ id, name, note }) => ({ id, name, note }));

  return (
    <>
      <TopBar title="Dates" back={{ href: "/", label: "Back to Today" }} />
      <div className="cards">
        <section className="blk" aria-label="Add a date">
          <div className="hd">
            <h2>Add a date</h2>
          </div>
          <DateForm today={day} />
          <p className="mu small">It shows on Today for the 7 days before it.</p>
        </section>
        {list.length > 0 && (
          <section className="blk" aria-label="Your dates">
            <div className="hd">
              <h2>Your dates</h2>
            </div>
            <DateList dates={list} />
          </section>
        )}
      </div>
    </>
  );
}
