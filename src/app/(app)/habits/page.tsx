import { Habits } from "@/components/Habits";
import { TZ } from "@/lib/day";
import { loadBoard } from "@/lib/load";
import { requireUser } from "@/lib/session";

export default async function HabitsPage() {
  const user = await requireUser();
  return <Habits board={await loadBoard(user.id)} tz={TZ} />;
}
