import { boolean, date, index, integer, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth-schema";

export * from "./auth-schema";
export * from "./legacy-schema";

// One row of the home grid.
export const habits = pgTable(
  "habits",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    position: integer("position").notNull().default(0),
    // 1, 2 or 3: done in that order before anything else. null = not a priority.
    // Only one row holds each number; setPriority keeps it so (no unique index, so push never asks to truncate).
    priority: integer("priority"),
    // The owner's calendar day (Asia/Kolkata) the row was added. Days before it stay blank, not ✗.
    startDay: date("start_day").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("habits_user_idx").on(t.userId)],
);

// What the owner did with a row on one day. Only what they did is stored:
// a day with no mark is still open (today) or ✗ (any day before today).
// "fail" is a ✗ marked on purpose, when "My mistake" can't be used.
export const MARKS = ["done", "sick", "travel", "mistake", "fail"] as const;
export type Mark = (typeof MARKS)[number];

export const marks = pgTable(
  "marks",
  {
    habitId: uuid("habit_id").notNull().references(() => habits.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    day: date("day").notNull(),
    status: text("status").$type<Mark>().notNull(),
  },
  (t) => [primaryKey({ columns: [t.habitId, t.day] }), index("marks_user_idx").on(t.userId)],
);

// The steps of a routine. A row with at least one step is a routine:
// it gets its done mark when the last step is ticked.
export const routineSteps = pgTable(
  "routine_steps",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    habitId: uuid("habit_id").notNull().references(() => habits.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    position: integer("position").notNull().default(0),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("routine_steps_habit_idx").on(t.habitId), index("routine_steps_user_idx").on(t.userId)],
);

// A step ticked on one day.
export const stepChecks = pgTable(
  "step_checks",
  {
    stepId: uuid("step_id").notNull().references(() => routineSteps.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    day: date("day").notNull(),
  },
  (t) => [primaryKey({ columns: [t.stepId, t.day] }), index("step_checks_user_day_idx").on(t.userId, t.day)],
);

// The day's 3 musts and 3 don'ts. Each is one of the rows (habitId set: its tick is the row's mark)
// or a task just for that day (habitId null: its tick is `done`).
export const ITEM_KINDS = ["must", "dont"] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

export const dayItems = pgTable(
  "day_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    day: date("day").notNull(),
    kind: text("kind").$type<ItemKind>().notNull(),
    habitId: uuid("habit_id").references(() => habits.id, { onDelete: "cascade" }),
    name: text("name").notNull().default(""),
    done: boolean("done").notNull().default(false),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("day_items_user_day_idx").on(t.userId, t.day)],
);

// Up to 3 things for one week, Monday to Sunday.
export const weekGoals = pgTable(
  "week_goals",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    weekStart: date("week_start").notNull(), // the Monday
    name: text("name").notNull(),
    done: boolean("done").notNull().default(false),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("week_goals_user_week_idx").on(t.userId, t.weekStart)],
);

// Important dates. A yearly one comes back every year on the same month and day.
export const importantDates = pgTable(
  "important_dates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    day: date("day").notNull(),
    yearly: boolean("yearly").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("important_dates_user_idx").on(t.userId)],
);
