import { describe, it, expect, beforeEach } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import path from "path";
import { fileURLToPath } from "url";
import { schema } from "@sem-agency/db";
import {
  sites,
  agents,
  pipelineItems,
  technicalIssues,
  reports,
  activityLog,
  tasks,
  linkProspects,
} from "@sem-agency/db";
import { buildSiteDataContext } from "./chatContext.js";
import { buildChatSystemPrompt } from "./chatSystemPrompt.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function createTestDb() {
  const sqlite = new Database(":memory:");
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  const db = drizzle(sqlite, { schema });
  const migrationsPath = path.resolve(__dirname, "../../../packages/db/drizzle");
  migrate(db, { migrationsFolder: migrationsPath });
  return db;
}

type TestDb = ReturnType<typeof createTestDb>;

describe("chatContext", () => {
  let db: TestDb;
  const siteId = "test-site-ctx";

  beforeEach(() => {
    db = createTestDb();

    db.insert(sites)
      .values({
        id: siteId,
        name: "Context Test Site",
        domain: "context-test.com",
        status: "active",
        competitors: JSON.stringify(["rival.com"]),
        topicClusters: JSON.stringify(["SEO", "Marketing"]),
        contentPolicy: "Always be helpful and accurate.",
      })
      .run();

    db.insert(agents)
      .values([
        { id: "a1", siteId, type: "strategist", name: "Strategist", model: "opus", status: "active" },
        { id: "a2", siteId, type: "writer", name: "Writer", model: "sonnet", status: "active" },
      ])
      .run();

    db.insert(pipelineItems)
      .values([
        {
          id: "p1", siteId, briefId: "b1", title: "Test Article One",
          primaryKeyword: "test keyword", secondaryKeywords: "[]",
          searchIntent: "informational", buyerJourneyStage: "awareness",
          topicCluster: "SEO", contentType: "blog_post", currentState: "proposed",
          priorityScore: 5,
        },
        {
          id: "p2", siteId, briefId: "b2", title: "Published Guide",
          primaryKeyword: "guide keyword", secondaryKeywords: "[]",
          searchIntent: "informational", buyerJourneyStage: "awareness",
          topicCluster: "Marketing", contentType: "guide", currentState: "published",
          priorityScore: 8, publishedUrl: "https://context-test.com/guide",
        },
      ])
      .run();

    db.insert(technicalIssues)
      .values({
        id: "i1", siteId, issue: "Broken link on /about",
        severity: "high", category: "links",
        affectedUrls: JSON.stringify(["/about"]), status: "open",
      })
      .run();

    db.insert(tasks)
      .values({
        id: "t1", siteId, taskType: "write_article",
        payload: "{}", status: "pending", priority: 3,
      })
      .run();

    db.insert(reports)
      .values({
        id: "r1", siteId, reportType: "weekly_health",
        reportDate: "2026-03-01", metrics: "{}",
        content: "Site health is good overall with minor issues.",
      })
      .run();

    db.insert(linkProspects)
      .values([
        { id: "lp1", siteId, domain: "prospect1.com", domainRating: 55, state: "discovered" },
        { id: "lp2", siteId, domain: "prospect2.com", domainRating: 70, state: "qualified" },
      ])
      .run();

    db.insert(activityLog)
      .values({
        id: "al1", siteId, actor: "Strategist", actorType: "agent",
        action: "completed strategy task", entityType: "task", entityId: "t0",
      })
      .run();
  });

  describe("buildSiteDataContext", () => {
    it("includes pipeline overview with counts", () => {
      const ctx = buildSiteDataContext(db as any, siteId);
      expect(ctx).toContain("Pipeline Overview");
      expect(ctx).toContain("proposed");
      expect(ctx).toContain("published");
    });

    it("includes pipeline items with details", () => {
      const ctx = buildSiteDataContext(db as any, siteId);
      expect(ctx).toContain("Test Article One");
      expect(ctx).toContain("Published Guide");
      expect(ctx).toContain("https://context-test.com/guide");
    });

    it("includes agents with status", () => {
      const ctx = buildSiteDataContext(db as any, siteId);
      expect(ctx).toContain("Strategist");
      expect(ctx).toContain("Writer");
      expect(ctx).toContain("status=active");
    });

    it("includes open technical issues", () => {
      const ctx = buildSiteDataContext(db as any, siteId);
      expect(ctx).toContain("Broken link on /about");
      expect(ctx).toContain("high");
    });

    it("includes pending tasks", () => {
      const ctx = buildSiteDataContext(db as any, siteId);
      expect(ctx).toContain("write_article");
      expect(ctx).toContain("priority: 3");
    });

    it("includes recent reports", () => {
      const ctx = buildSiteDataContext(db as any, siteId);
      expect(ctx).toContain("weekly_health");
      expect(ctx).toContain("Site health is good");
    });

    it("includes link prospect summary", () => {
      const ctx = buildSiteDataContext(db as any, siteId);
      expect(ctx).toContain("Link Prospects");
      expect(ctx).toContain("discovered");
      expect(ctx).toContain("qualified");
    });

    it("includes recent activity", () => {
      const ctx = buildSiteDataContext(db as any, siteId);
      expect(ctx).toContain("completed strategy task");
    });
  });

  describe("buildChatSystemPrompt", () => {
    it("includes site name and domain", () => {
      const site = db.select().from(sites).all()[0];
      const prompt = buildChatSystemPrompt(db as any, site);
      expect(prompt).toContain("Context Test Site");
      expect(prompt).toContain("context-test.com");
    });

    it("includes competitors", () => {
      const site = db.select().from(sites).all()[0];
      const prompt = buildChatSystemPrompt(db as any, site);
      expect(prompt).toContain("rival.com");
    });

    it("includes topic clusters", () => {
      const site = db.select().from(sites).all()[0];
      const prompt = buildChatSystemPrompt(db as any, site);
      expect(prompt).toContain("SEO");
      expect(prompt).toContain("Marketing");
    });

    it("includes content policy snippet", () => {
      const site = db.select().from(sites).all()[0];
      const prompt = buildChatSystemPrompt(db as any, site);
      expect(prompt).toContain("Always be helpful");
    });

    it("includes today's date", () => {
      const site = db.select().from(sites).all()[0];
      const prompt = buildChatSystemPrompt(db as any, site);
      const today = new Date().toISOString().split("T")[0];
      expect(prompt).toContain(today);
    });
  });
});
