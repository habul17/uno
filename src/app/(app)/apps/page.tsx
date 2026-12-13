import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/db";
import { apps, STATUSES, weeks } from "@/db/schema";
import { addApp, setArchived } from "@/app/actions";
import { InlineAdd } from "@/components/InlineAdd";
import { SignOut } from "@/components/SignOut";
import { requireUser } from "@/lib/session";
import { weekStart, weeksAgo } from "@/lib/week";

const ORDER = ["building", "idea", "live", "paused"] as const;

export default async function Apps() {
  const user = await requireUser();
  const [list, played] = await Promise.all([
    db.select().from(apps).where(eq(apps.userId, user.id)).orderBy(asc(apps.name)),
    db.select().from(weeks).where(eq(weeks.userId, user.id)),
  ]);
  const current = weekStart();
  const last = new Map<string, string>();
  for (const w of played) if (w.appId && (!last.get(w.appId) || w.weekStart > last.get(w.appId)!)) last.set(w.appId, w.weekStart);

  const active = list.filter((a) => !a.archived);
  const archived = list.filter((a) => a.archived);

  return (
    <>
      <h1>Apps</h1>
      <InlineAdd placeholder="New app name" action={addApp} />
      <div className="col" style={{ gap: 32 }}>
        {ORDER.filter((s) => STATUSES.includes(s)).map((s) => {
          const group = active.filter((a) => a.status === s);
          if (!group.length) return null;
          return (
            <section key={s} className="col" style={{ gap: 6 }}>
              <h2 style={{ textTransform: "capitalize" }}>{s}</h2>
              <div className="col">
                {group.map((a) => (
                  <Link key={a.id} href={`/apps/${a.id}`} className="li"><span>{a.name}</span><span className="mu">{weeksAgo(last.get(a.id), current)}</span></Link>
                ))}
              </div>
            </section>
          );
        })}
        {!active.length && <p className="mu">No apps yet. Add the first one above.</p>}
      </div>
      {archived.length > 0 && (
        <details>
          <summary className="lnk" style={{ cursor: "pointer", listStyle: "none" }}>Archived ({archived.length})</summary>
          <div className="col">
            {archived.map((a) => (
              <form key={a.id} action={async () => { "use server"; await setArchived(a.id, false); }} className="kv" style={{ minHeight: 48 }}>
                <span className="mu">{a.name}</span>
                <button className="lnk" type="submit">Restore</button>
              </form>
            ))}
          </div>
        </details>
      )}
      <div><SignOut /></div>
    </>
  );
}
