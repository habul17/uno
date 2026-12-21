import { eq } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/db";
import { importantDates } from "@/db/schema";
import { DateForm } from "@/components/DateForm";
import { DateList } from "@/components/DateList";
import { daysFrom, inDays, nextOccurrence, shortDate, today } from "@/lib/day";
import { requireUser } from "@/lib/session";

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
      <div>
        <Link href="/" className="lnk">
          ← Back
        </Link>
      </div>
      <h1>Dates</h1>
      <DateForm today={day} />
      {list.length > 0 && <DateList dates={list} />}
    </>
  );
}
