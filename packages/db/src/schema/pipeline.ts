import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";
import { sites } from "./sites";

export const pipelineItems = sqliteTable("pipeline_items", {
  id: text("id").primaryKey(),
  siteId: text("site_id")
    .notNull()
    .references(() => sites.id, { onDelete: "cascade" }),
  briefId: text("brief_id").notNull(),
  title: text("title").notNull(),
  primaryKeyword: text("primary_keyword").notNull(),
  secondaryKeywords: text("secondary_keywords").notNull().default("[]"), // JSON array
  searchIntent: text("search_intent").notNull().default("informational"),
  buyerJourneyStage: text("buyer_journey_stage").notNull().default("awareness"),
  topicCluster: text("topic_cluster").notNull().default(""),
  contentType: text("content_type", {
    enum: ["blog_post", "guide", "pillar_page", "resource_page", "landing_page"],
  })
    .notNull()
    .default("blog_post"),
  currentState: text("current_state", {
    enum: [
      "proposed",
      "approved",
      "in_writing",
      "in_review",
      "revision_needed",
      "cmo_review",
      "ready_to_publish",
      "published",
      "rejected",
    ],
  })
    .notNull()
    .default("proposed"),
  priorityScore: real("priority_score").notNull().default(0),
  briefData: text("brief_data"), // JSON
  draftData: text("draft_data"), // JSON
  reviewData: text("review_data"), // JSON
  revisionCount: integer("revision_count").notNull().default(0),
  targetPublishDate: text("target_publish_date"),
  publishedUrl: text("published_url"),
  proposedAt: text("proposed_at"),
  approvedAt: text("approved_at"),
  writingStartedAt: text("writing_started_at"),
  reviewStartedAt: text("review_started_at"),
  cmoReviewAt: text("cmo_review_at"),
  publishedAt: text("published_at"),
  performance30d: text("performance_30d"), // JSON
  performance60d: text("performance_60d"), // JSON
  performance90d: text("performance_90d"), // JSON
  createdAt: text("created_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
  updatedAt: text("updated_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});

export const contentRequests = sqliteTable("content_requests", {
  id: text("id").primaryKey(),
  siteId: text("site_id")
    .notNull()
    .references(() => sites.id, { onDelete: "cascade" }),
  requestedTitle: text("requested_title").notNull(),
  requestedContext: text("requested_context"),
  requestedByAgent: text("requested_by_agent").notNull(),
  status: text("status", {
    enum: ["pending", "in_pipeline", "fulfilled"],
  })
    .notNull()
    .default("pending"),
  fulfilledByBriefId: text("fulfilled_by_brief_id"),
  createdAt: text("created_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});
