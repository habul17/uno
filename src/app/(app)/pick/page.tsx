import { and, asc, eq } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { apps } from "@/db/schema";
import { pickApp } from "@/app/actions";
import { requireUser } from "@/lib/session";

async function choose(appId: string) {
  "use server";
  await pickApp(appId);
  redirect("/");
}

async function skip() {
  "use server";
  await pickApp(null);
  redirect("/");
}

export default async function Pick() {
  const user = await requireUser();
  const list = await db.select().from(apps).where(and(eq(apps.userId, user.id), eq(apps.archived, false))).orderBy(asc(apps.name));
  return (
    <>
      <div><Link href="/" className="lnk">Back</Link></div>
      <h1>Pick this week&apos;s app</h1>
      <div className="col">
        {list.map((a) => (
          <form key={a.id} action={choose.bind(null, a.id)}>
            <button className="li" type="submit"><span>{a.name}</span><span className="mu" style={{ textTransform: "capitalize" }}>{a.status}</span></button>
          </form>
        ))}
        {!list.length && <p className="mu">No apps yet. <Link href="/apps" style={{ textDecoration: "underline" }}>Add one</Link></p>}
      </div>
      <form action={skip}><button className="lnk" type="submit">Skip this week</button></form>
    </>
  );
}
