import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { apps, weeks } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { formatWeek, weekStart } from "@/lib/week";

export default async function History() {
  const user = await requireUser();
  const rows = await db
    .select({ weekStart: weeks.weekStart, name: apps.name })
    .from(weeks)
    .leftJoin(apps, eq(weeks.appId, apps.id))
    .where(eq(weeks.userId, user.id))
    .orderBy(desc(weeks.weekStart));
  const current = weekStart();

  return (
    <>
      <h1>History</h1>
      {rows.length ? (
        <div className="col">
          {rows.map((r) => (
            <div key={r.weekStart} className="kv" style={{ minHeight: 52, fontSize: 17 }}>
              <span>{r.name ?? "No app"}</span>
              <span className="mu">{r.weekStart === current ? "This week" : `Week of ${formatWeek(r.weekStart)}`}</span>
            </div>
          ))}
        </div>
      ) : (
        <p className="mu">Nothing yet. Pick this week&apos;s app to start.</p>
      )}
    </>
  );
}
