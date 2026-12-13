import { and, asc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { apps, tasks, weeks } from "@/db/schema";
import { addTask, pickApp } from "@/app/actions";
import { DangerZone } from "@/components/DangerZone";
import { Details } from "@/components/Details";
import { InlineAdd } from "@/components/InlineAdd";
import { StatusButton } from "@/components/StatusButton";
import { TaskList } from "@/components/TaskList";
import { requireUser } from "@/lib/session";
import { weekStart } from "@/lib/week";

export default async function AppPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [app] = await db.select().from(apps).where(and(eq(apps.id, id), eq(apps.userId, user.id)));
  if (!app) notFound();

  const [list, [row]] = await Promise.all([
    db.select().from(tasks).where(and(eq(tasks.appId, app.id), eq(tasks.userId, user.id))).orderBy(asc(tasks.position)),
    db.select().from(weeks).where(and(eq(weeks.userId, user.id), eq(weeks.weekStart, weekStart()))),
  ]);
  const items = list.map((t) => ({ id: t.id, title: t.title, done: t.done }));
  const isFocus = row?.appId === app.id;

  async function makeFocus() {
    "use server";
    await pickApp(app.id);
  }

  return (
    <>
      <div><Link href="/apps" className="lnk">Back</Link></div>
      <div className="col" style={{ gap: 6 }}>
        <h1>{app.name}</h1>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span className="mu">Status</span>
          <StatusButton appId={app.id} status={app.status} />
        </div>
      </div>
      <form action={makeFocus}>
        <button className="btn pri" type="submit" disabled={isFocus}>{isFocus ? "This week’s app" : "Make this week’s app"}</button>
      </form>
      <section className="col" style={{ gap: 6 }}>
        <h2>Tasks</h2>
        {items.length > 0 && <TaskList key={items.map((t) => t.id + t.done).join()} appId={app.id} tasks={items} removable />}
        <div style={{ paddingTop: 8 }}><InlineAdd placeholder="Add a task" action={addTask.bind(null, app.id)} /></div>
      </section>
      <Details appId={app.id} notes={app.notes} liveUrl={app.liveUrl} repoUrl={app.repoUrl} folder={app.folder} />
      <DangerZone appId={app.id} />
    </>
  );
}
