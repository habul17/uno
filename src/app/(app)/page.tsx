import { Today } from "@/components/Today";
import { TZ } from "@/lib/day";
import { loadBoard } from "@/lib/load";
import { requireUser } from "@/lib/session";

export default async function TodayPage() {
  const user = await requireUser();
  return <Today board={await loadBoard(user.id)} tz={TZ} />;
}
