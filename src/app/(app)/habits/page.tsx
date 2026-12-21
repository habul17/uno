import { Board } from "@/components/Board";
import { HabitsTop } from "@/components/HabitsTop";
import { TZ } from "@/lib/day";
import { loadBoard } from "@/lib/load";
import { requireUser } from "@/lib/session";

// The second page: every habit as a card, today first, older days to the right.
export default async function HabitsPage() {
  const user = await requireUser();
  const b = await loadBoard(user.id);
  return (
    <>
      <HabitsTop empty={b.rows.length === 0} />
      <Board view="habits" today={b.day} tz={TZ} days={b.days} rows={b.rows} checked={b.checked} items={b.items} hint={b.hint} />
    </>
  );
}
