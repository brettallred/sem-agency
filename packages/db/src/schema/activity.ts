import { sqliteTable, text } from "drizzle-orm/sqlite-core";
import { sites } from "./sites";

export const activityLog = sqliteTable("activity_log", {
  id: text("id").primaryKey(),
  siteId: text("site_id")
    .notNull()
    .references(() => sites.id, { onDelete: "cascade" }),
  actor: text("actor").notNull(),
  actorType: text("actor_type", {
    enum: ["agent", "user", "system"],
  }).notNull(),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id"),
  details: text("details"), // JSON
  resolvedAt: text("resolved_at"),
  createdAt: text("created_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});
