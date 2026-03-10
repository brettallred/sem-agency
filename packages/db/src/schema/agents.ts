import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { sites } from "./sites";

export const agents = sqliteTable("agents", {
  id: text("id").primaryKey(),
  siteId: text("site_id")
    .notNull()
    .references(() => sites.id, { onDelete: "cascade" }),
  type: text("type", {
    enum: [
      "strategist",
      "writer",
      "editor",
      "technical_seo",
      "analytics",
      "web_developer",
      "link_builder",
      "link_outreach",
      "image_generator",
    ],
  }).notNull(),
  name: text("name").notNull(),
  status: text("status", { enum: ["active", "paused", "error"] })
    .notNull()
    .default("active"),
  model: text("model").notNull().default("opus"),
  lastHeartbeatAt: text("last_heartbeat_at"),
  config: text("config").notNull().default("{}"), // JSON
  createdAt: text("created_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});

export const agentRuns = sqliteTable("agent_runs", {
  id: text("id").primaryKey(),
  siteId: text("site_id")
    .notNull()
    .references(() => sites.id, { onDelete: "cascade" }),
  agentId: text("agent_id")
    .notNull()
    .references(() => agents.id, { onDelete: "cascade" }),
  agentType: text("agent_type").notNull(),
  taskId: text("task_id"),
  taskType: text("task_type"),
  status: text("status", {
    enum: ["running", "success", "failed", "timeout"],
  })
    .notNull()
    .default("running"),
  output: text("output"), // JSON
  durationSeconds: integer("duration_seconds"),
  createdAt: text("created_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});
