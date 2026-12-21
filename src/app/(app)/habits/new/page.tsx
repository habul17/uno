import { eq, max } from "drizzle-orm";
import { db } from "@/db";
import { habits } from "@/db/schema";
import { NewHabit } from "@/components/NewHabit";
import { colorIndex } from "@/lib/palette";
import { requireUser } from "@/lib/session";

// "+" on Habits: a new habit. Its color starts as the one its place in the list would give it.
export default async function NewHabitPage() {
  const user = await requireUser();
  const [{ top }] = await db.select({ top: max(habits.position) }).from(habits).where(eq(habits.userId, user.id));
  return <NewHabit color={colorIndex(null, (top ?? -1) + 1)} />;
}
