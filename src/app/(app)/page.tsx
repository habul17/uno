import { Board } from "@/components/Board";
import { ComingUp } from "@/components/ComingUp";
import { TodayMenu } from "@/components/TodayMenu";
import { TopBar } from "@/components/TopBar";
import { Week } from "@/components/Week";
import { TZ } from "@/lib/day";
import { loadBoard } from "@/lib/load";
import { requireUser } from "@/lib/session";

// The first page: this week, dates coming up, and today's musts and don'ts.
export default async function TodayPage() {
  const user = await requireUser();
  const b = await loadBoard(user.id);
  return (
    <>
      <TopBar title="Today">
        <TodayMenu />
      </TopBar>
      <div className="parts">
        <Week goals={b.goals} />
        {b.soon.length > 0 && <ComingUp dates={b.soon} />}
        <Board view="today" today={b.day} tz={TZ} days={b.days} rows={b.rows} checked={b.checked} items={b.items} />
      </div>
    </>
  );
}
