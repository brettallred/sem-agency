import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";
import { sites } from "./sites";

export const technicalIssues = sqliteTable("technical_issues", {
  id: text("id").primaryKey(),
  siteId: text("site_id")
    .notNull()
    .references(() => sites.id, { onDelete: "cascade" }),
  issue: text("issue").notNull(),
  severity: text("severity", {
    enum: ["critical", "high", "medium", "low"],
  }).notNull(),
  category: text("category").notNull(),
  affectedUrls: text("affected_urls").notNull().default("[]"), // JSON array
  recommendation: text("recommendation"),
  status: text("status", {
    enum: ["open", "in_progress", "resolved", "ignored"],
  })
    .notNull()
    .default("open"),
  createdAt: text("created_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
  resolvedAt: text("resolved_at"),
});

export const performanceLogs = sqliteTable("performance_logs", {
  id: text("id").primaryKey(),
  siteId: text("site_id")
    .notNull()
    .references(() => sites.id, { onDelete: "cascade" }),
  pipelineItemId: text("pipeline_item_id"),
  articleTitle: text("article_title").notNull(),
  keyword: text("keyword").notNull(),
  checkType: text("check_type", { enum: ["30d", "60d", "90d"] }).notNull(),
  metrics: text("metrics").notNull().default("{}"), // JSON
  classification: text("classification", {
    enum: ["overperformer", "on_track", "underperformer", "failed"],
  }).notNull(),
  createdAt: text("created_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});

export const reports = sqliteTable("reports", {
  id: text("id").primaryKey(),
  siteId: text("site_id")
    .notNull()
    .references(() => sites.id, { onDelete: "cascade" }),
  reportType: text("report_type", {
    enum: ["weekly_health", "weekly_performance", "monthly", "full_audit"],
  }).notNull(),
  reportDate: text("report_date").notNull(),
  metrics: text("metrics").notNull().default("{}"), // JSON
  content: text("content").notNull(),
  createdAt: text("created_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});

export const competitorSnapshots = sqliteTable("competitor_snapshots", {
  id: text("id").primaryKey(),
  siteId: text("site_id")
    .notNull()
    .references(() => sites.id, { onDelete: "cascade" }),
  domain: text("domain").notNull(),
  snapshotDate: text("snapshot_date").notNull(),
  domainRating: real("domain_rating"),
  organicTraffic: integer("organic_traffic"),
  organicKeywordsCount: integer("organic_keywords_count"),
  referringDomainsCount: integer("referring_domains_count"),
  topKeywords: text("top_keywords"), // JSON
  topReferringDomains: text("top_referring_domains"), // JSON
});
