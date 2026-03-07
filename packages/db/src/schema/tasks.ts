import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { sites } from "./sites";

export const tasks = sqliteTable("tasks", {
  id: text("id").primaryKey(),
  siteId: text("site_id")
    .notNull()
    .references(() => sites.id, { onDelete: "cascade" }),
  taskType: text("task_type").notNull(),
  payload: text("payload").notNull().default("{}"), // JSON
  status: text("status", {
    enum: ["pending", "claimed", "completed", "failed"],
  })
    .notNull()
    .default("pending"),
  priority: integer("priority").notNull().default(1),
  claimedAt: text("claimed_at"),
  completedAt: text("completed_at"),
  errorMessage: text("error_message"),
  createdAt: text("created_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});

export const scheduledJobs = sqliteTable("scheduled_jobs", {
  id: text("id").primaryKey(),
  siteId: text("site_id")
    .notNull()
    .references(() => sites.id, { onDelete: "cascade" }),
  jobId: text("job_id").notNull(),
  taskType: text("task_type").notNull(),
  cronExpression: text("cron_expression").notNull(),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
  lastRunAt: text("last_run_at"),
  nextRunAt: text("next_run_at"),
});
