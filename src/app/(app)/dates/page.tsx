import { eq } from "drizzle-orm";
import { db } from "@/db";
import { importantDates } from "@/db/schema";
import { Dates } from "@/components/Dates";
import { today } from "@/lib/day";
import { requireUser } from "@/lib/session";

// Important dates. Each one shows on Today for the 7 days before it.
export default async function DatesPage() {
  const user = await requireUser();
  const rows = await db
    .select({ id: importantDates.id, name: importantDates.name, day: importantDates.day, yearly: importantDates.yearly })
    .from(importantDates)
    .where(eq(importantDates.userId, user.id));
  return <Dates today={today()} dates={rows} />;
}
