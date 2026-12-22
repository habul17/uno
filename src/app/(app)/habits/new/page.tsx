import { and, eq, isNotNull } from "drizzle-orm";
import { db } from "@/db";
import { habits } from "@/db/schema";
import { NewHabit } from "@/components/NewHabit";
import { requireUser } from "@/lib/session";

// "+" on Habits: a new habit. The priority list says which habit has each number now.
export default async function NewHabitPage() {
  const user = await requireUser();
  const others = await db
    .select({ name: habits.name, priority: habits.priority })
    .from(habits)
    .where(and(eq(habits.userId, user.id), isNotNull(habits.priority)));
  return <NewHabit taken={Object.fromEntries(others.map((o) => [o.priority!, o.name]))} />;
}
