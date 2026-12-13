import { and, asc, eq } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/db";
import { apps, tasks, weeks } from "@/db/schema";
import { TaskList } from "@/components/TaskList";
import { requireUser } from "@/lib/session";
import { weekStart } from "@/lib/week";

export default async function ThisWeek() {
  const user = await requireUser();
  const [row] = await db.select().from(weeks).where(and(eq(weeks.userId, user.id), eq(weeks.weekStart, weekStart())));
  const [app] = row?.appId ? await db.select().from(apps).where(and(eq(apps.id, row.appId), eq(apps.userId, user.id))) : [];

  if (!app) {
    return (
      <section className="col" style={{ gap: 20, paddingTop: 64 }}>
        <h1>No app picked for this week</h1>
        <div><Link href="/pick" className="btn pri">Pick this week&apos;s app</Link></div>
      </section>
    );
  }

  const list = await db.select().from(tasks).where(and(eq(tasks.appId, app.id), eq(tasks.userId, user.id))).orderBy(asc(tasks.position));
  const items = list.map((t) => ({ id: t.id, title: t.title, done: t.done }));

  return (
    <>
      <section aria-label="This week's app" className="col" style={{ gap: 8 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <span className="mu">This week</span>
          <Link href="/pick" className="lnk">Change</Link>
        </div>
        <h1>
          <Link href={`/apps/${app.id}`} className="h1btn" aria-label={`Open ${app.name}`}>
            {app.name}
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#8F8F8F" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
          </Link>
        </h1>
      </section>
      <section className="col" style={{ gap: 6 }}>
        <h2>Tasks</h2>
        {items.length ? (
          <TaskList key={items.map((t) => t.id + t.done).join()} appId={app.id} tasks={items} />
        ) : (
          <p className="mu">No tasks yet. <Link href={`/apps/${app.id}`} style={{ textDecoration: "underline" }}>Add some</Link></p>
        )}
      </section>
    </>
  );
}
