"use server";

import { and, asc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { apps, STATUSES, type Status, tasks, weeks } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { weekStart } from "@/lib/week";

function refresh() {
  revalidatePath("/", "layout");
}

async function ownApp(userId: string, appId: string) {
  const [app] = await db.select().from(apps).where(and(eq(apps.id, appId), eq(apps.userId, userId)));
  if (!app) throw new Error("App not found");
  return app;
}

export async function pickApp(appId: string | null) {
  const user = await requireUser();
  if (appId) await ownApp(user.id, appId);
  const ws = weekStart();
  await db
    .insert(weeks)
    .values({ userId: user.id, weekStart: ws, appId })
    .onConflictDoUpdate({ target: [weeks.userId, weeks.weekStart], set: { appId } });
  refresh();
}

export async function addApp(name: string) {
  const user = await requireUser();
  const clean = name.trim().slice(0, 80);
  if (!clean) return;
  await db.insert(apps).values({ userId: user.id, name: clean });
  refresh();
}

export async function setStatus(appId: string, status: Status) {
  const user = await requireUser();
  if (!STATUSES.includes(status)) return;
  await ownApp(user.id, appId);
  await db.update(apps).set({ status }).where(and(eq(apps.id, appId), eq(apps.userId, user.id)));
  refresh();
}

export async function saveDetails(appId: string, data: { notes?: string; liveUrl?: string; repoUrl?: string; folder?: string }) {
  const user = await requireUser();
  await ownApp(user.id, appId);
  const set: Partial<typeof apps.$inferInsert> = {};
  if (data.notes !== undefined) set.notes = data.notes.slice(0, 5000);
  if (data.liveUrl !== undefined) set.liveUrl = data.liveUrl.trim().slice(0, 300);
  if (data.repoUrl !== undefined) set.repoUrl = data.repoUrl.trim().slice(0, 300);
  if (data.folder !== undefined) set.folder = data.folder.trim().slice(0, 300);
  await db.update(apps).set(set).where(and(eq(apps.id, appId), eq(apps.userId, user.id)));
  refresh();
}

export async function setArchived(appId: string, archived: boolean) {
  const user = await requireUser();
  await ownApp(user.id, appId);
  await db.update(apps).set({ archived }).where(and(eq(apps.id, appId), eq(apps.userId, user.id)));
  refresh();
}

export async function deleteApp(appId: string) {
  const user = await requireUser();
  await ownApp(user.id, appId);
  await db.delete(apps).where(and(eq(apps.id, appId), eq(apps.userId, user.id)));
  refresh();
}

export async function addTask(appId: string, title: string) {
  const user = await requireUser();
  await ownApp(user.id, appId);
  const clean = title.trim().slice(0, 200);
  if (!clean) return;
  const existing = await db.select({ p: tasks.position }).from(tasks).where(eq(tasks.appId, appId));
  const position = existing.length ? Math.max(...existing.map((t) => t.p)) + 1 : 0;
  await db.insert(tasks).values({ appId, userId: user.id, title: clean, position });
  refresh();
}

export async function toggleTask(taskId: string, done: boolean) {
  const user = await requireUser();
  await db.update(tasks).set({ done }).where(and(eq(tasks.id, taskId), eq(tasks.userId, user.id)));
  refresh();
}

export async function deleteTask(taskId: string) {
  const user = await requireUser();
  await db.delete(tasks).where(and(eq(tasks.id, taskId), eq(tasks.userId, user.id)));
  refresh();
}

export async function reorderTasks(appId: string, orderedIds: string[]) {
  const user = await requireUser();
  await ownApp(user.id, appId);
  const mine = await db.select({ id: tasks.id }).from(tasks).where(and(eq(tasks.appId, appId), eq(tasks.userId, user.id))).orderBy(asc(tasks.position));
  const valid = new Set(mine.map((t) => t.id));
  await Promise.all(
    orderedIds.filter((id) => valid.has(id)).map((id, position) =>
      db.update(tasks).set({ position }).where(and(eq(tasks.id, id), eq(tasks.userId, user.id))),
    ),
  );
  refresh();
}
