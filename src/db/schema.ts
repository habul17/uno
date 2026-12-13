import { boolean, date, index, integer, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth-schema";

export * from "./auth-schema";

export const STATUSES = ["idea", "building", "live", "paused"] as const;
export type Status = (typeof STATUSES)[number];

export const apps = pgTable(
  "apps",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    status: text("status").$type<Status>().notNull().default("idea"),
    notes: text("notes").notNull().default(""),
    liveUrl: text("live_url").notNull().default(""),
    repoUrl: text("repo_url").notNull().default(""),
    folder: text("folder").notNull().default(""),
    archived: boolean("archived").notNull().default(false),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("apps_user_idx").on(t.userId)],
);

export const tasks = pgTable(
  "tasks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    appId: uuid("app_id").notNull().references(() => apps.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    done: boolean("done").notNull().default(false),
    position: integer("position").notNull().default(0),
  },
  (t) => [index("tasks_app_idx").on(t.appId)],
);

// One row per week. "This week", History and "last worked on" all come from here.
export const weeks = pgTable(
  "weeks",
  {
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    weekStart: date("week_start").notNull(),
    appId: uuid("app_id").references(() => apps.id, { onDelete: "set null" }),
  },
  (t) => [primaryKey({ columns: [t.userId, t.weekStart] })],
);
