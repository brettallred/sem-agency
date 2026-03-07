import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const sites = sqliteTable("sites", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  domain: text("domain").notNull().unique(),
  status: text("status", { enum: ["active", "paused", "setup"] })
    .notNull()
    .default("setup"),
  contentPolicy: text("content_policy"),
  publishingInstructions: text("publishing_instructions"),
  competitors: text("competitors"), // JSON array of competitor domains
  topicClusters: text("topic_clusters"), // JSON array of topic cluster names
  targetProposedBriefs: integer("target_proposed_briefs").notNull().default(5),
  createdAt: text("created_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
  updatedAt: text("updated_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});

export const siteSecrets = sqliteTable("site_secrets", {
  id: text("id").primaryKey(),
  siteId: text("site_id")
    .notNull()
    .references(() => sites.id, { onDelete: "cascade" }),
  key: text("key").notNull(),
  value: text("value").notNull(),
  createdAt: text("created_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
  updatedAt: text("updated_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});
