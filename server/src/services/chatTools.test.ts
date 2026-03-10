import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { nanoid } from "nanoid";
import path from "path";
import { fileURLToPath } from "url";
import { schema } from "@sem-agency/db";
import {
  sites,
  agents,
  pipelineItems,
  technicalIssues,
  reports,
  linkProspects,
  activityLog,
  tasks,
} from "@sem-agency/db";
import { executeChatTool, CHAT_TOOLS } from "./chatTools.js";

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

describe("chatTools", () => {
  let db: TestDb;
  const siteId = "test-site-1";

  beforeEach(() => {
    db = createTestDb();

    // Seed a site
    db.insert(sites)
      .values({
        id: siteId,
        name: "Test Site",
        domain: "test.com",
        status: "active",
        competitors: JSON.stringify(["competitor1.com"]),
        topicClusters: JSON.stringify(["SEO", "Content Marketing"]),
      })
      .run();

    // Seed agents
    db.insert(agents)
      .values([
        { id: "agent-1", siteId, type: "strategist", name: "Strategist", model: "opus", status: "active" },
        { id: "agent-2", siteId, type: "writer", name: "Writer", model: "sonnet", status: "active" },
        { id: "agent-3", siteId, type: "editor", name: "Editor", model: "opus", status: "paused" },
      ])
      .run();

    // Seed pipeline items
    db.insert(pipelineItems)
      .values([
        {
          id: "pi-1",
          siteId,
          briefId: "brief-1",
          title: "How to Do SEO",
          primaryKeyword: "seo guide",
          secondaryKeywords: "[]",
          searchIntent: "informational",
          buyerJourneyStage: "awareness",
          topicCluster: "SEO",
          contentType: "blog_post",
          currentState: "proposed",
          priorityScore: 5,
        },
        {
          id: "pi-2",
          siteId,
          briefId: "brief-2",
          title: "Content Marketing Tips",
          primaryKeyword: "content marketing",
          secondaryKeywords: "[]",
          searchIntent: "informational",
          buyerJourneyStage: "awareness",
          topicCluster: "Content Marketing",
          contentType: "guide",
          currentState: "published",
          priorityScore: 8,
          publishedUrl: "https://test.com/content-marketing-tips",
        },
      ])
      .run();

    // Seed technical issues
    db.insert(technicalIssues)
      .values([
        {
          id: "issue-1",
          siteId,
          issue: "Missing meta description",
          severity: "high",
          category: "on-page",
          affectedUrls: JSON.stringify(["/page1"]),
          status: "open",
        },
        {
          id: "issue-2",
          siteId,
          issue: "Slow page load",
          severity: "critical",
          category: "performance",
          affectedUrls: JSON.stringify(["/page2"]),
          status: "open",
        },
      ])
      .run();

    // Seed reports
    db.insert(reports)
      .values({
        id: "report-1",
        siteId,
        reportType: "weekly_health",
        reportDate: "2026-03-01",
        metrics: "{}",
        content: "Weekly health report content with details about site performance.",
      })
      .run();

    // Seed link prospects
    db.insert(linkProspects)
      .values({
        id: "lp-1",
        siteId,
        domain: "example.com",
        domainRating: 45,
        monthlyTraffic: 10000,
        state: "discovered",
      })
      .run();

    // Seed tasks
    db.insert(tasks)
      .values({
        id: "task-1",
        siteId,
        taskType: "write_article",
        payload: "{}",
        status: "pending",
        priority: 2,
      })
      .run();

    // Seed activity
    db.insert(activityLog)
      .values({
        id: "act-1",
        siteId,
        actor: "Strategist",
        actorType: "agent",
        action: "completed generate_strategy",
        entityType: "task",
        entityId: "task-0",
      })
      .run();
  });

  it("exports CHAT_TOOLS with proper schema", () => {
    expect(CHAT_TOOLS.length).toBeGreaterThan(0);
    for (const tool of CHAT_TOOLS) {
      expect(tool.name).toBeTruthy();
      expect(tool.description).toBeTruthy();
      expect(tool.input_schema.type).toBe("object");
    }
  });

  describe("get_site_overview", () => {
    it("returns site overview with pipeline counts and agents", () => {
      const result = executeChatTool(db as any, siteId, "get_site_overview", {});
      expect(result).toContain("Test Site");
      expect(result).toContain("test.com");
      expect(result).toContain("proposed");
      expect(result).toContain("published");
      expect(result).toContain("Strategist");
      expect(result).toContain("Writer");
      expect(result).toContain("critical");
      expect(result).toContain("Pending Tasks: 1");
    });
  });

  describe("query_pipeline", () => {
    it("lists all pipeline items", () => {
      const result = executeChatTool(db as any, siteId, "query_pipeline", {});
      expect(result).toContain("How to Do SEO");
      expect(result).toContain("Content Marketing Tips");
      expect(result).toContain("Found 2");
    });

    it("filters by state", () => {
      const result = executeChatTool(db as any, siteId, "query_pipeline", {
        state: "proposed",
      });
      expect(result).toContain("How to Do SEO");
      expect(result).not.toContain("Content Marketing Tips");
    });

    it("filters by keyword", () => {
      const result = executeChatTool(db as any, siteId, "query_pipeline", {
        keyword: "seo",
      });
      expect(result).toContain("How to Do SEO");
      expect(result).not.toContain("Content Marketing Tips");
    });

    it("filters by content type", () => {
      const result = executeChatTool(db as any, siteId, "query_pipeline", {
        contentType: "guide",
      });
      expect(result).toContain("Content Marketing Tips");
      expect(result).not.toContain("How to Do SEO");
    });

    it("returns no results message when no matches", () => {
      const result = executeChatTool(db as any, siteId, "query_pipeline", {
        keyword: "nonexistent",
      });
      expect(result).toContain("No pipeline items found");
    });
  });

  describe("get_pipeline_item", () => {
    it("returns full item details", () => {
      const result = executeChatTool(db as any, siteId, "get_pipeline_item", {
        itemId: "pi-1",
      });
      expect(result).toContain("How to Do SEO");
      expect(result).toContain("seo guide");
      expect(result).toContain("proposed");
      expect(result).toContain("blog_post");
    });

    it("returns not found for invalid id", () => {
      const result = executeChatTool(db as any, siteId, "get_pipeline_item", {
        itemId: "nonexistent",
      });
      expect(result).toContain("not found");
    });
  });

  describe("query_agents", () => {
    it("lists all agents with status", () => {
      const result = executeChatTool(db as any, siteId, "query_agents", {});
      expect(result).toContain("Strategist");
      expect(result).toContain("Writer");
      expect(result).toContain("Editor");
      expect(result).toContain("paused");
      expect(result).toContain("3 agents");
    });
  });

  describe("query_issues", () => {
    it("lists all issues", () => {
      const result = executeChatTool(db as any, siteId, "query_issues", {});
      expect(result).toContain("Missing meta description");
      expect(result).toContain("Slow page load");
    });

    it("filters by severity", () => {
      const result = executeChatTool(db as any, siteId, "query_issues", {
        severity: "critical",
      });
      expect(result).toContain("Slow page load");
      expect(result).not.toContain("Missing meta description");
    });
  });

  describe("query_reports", () => {
    it("lists reports", () => {
      const result = executeChatTool(db as any, siteId, "query_reports", {});
      expect(result).toContain("weekly_health");
      expect(result).toContain("2026-03-01");
    });
  });

  describe("query_link_prospects", () => {
    it("lists prospects", () => {
      const result = executeChatTool(db as any, siteId, "query_link_prospects", {});
      expect(result).toContain("example.com");
      expect(result).toContain("DR: 45");
    });

    it("filters by min DR", () => {
      const result = executeChatTool(db as any, siteId, "query_link_prospects", {
        minDr: 50,
      });
      expect(result).toContain("No link prospects found");
    });
  });

  describe("query_activity", () => {
    it("lists activity entries", () => {
      const result = executeChatTool(db as any, siteId, "query_activity", {});
      expect(result).toContain("Strategist");
      expect(result).toContain("completed generate_strategy");
    });
  });

  describe("query_tasks", () => {
    it("lists tasks", () => {
      const result = executeChatTool(db as any, siteId, "query_tasks", {});
      expect(result).toContain("write_article");
      expect(result).toContain("pending");
    });

    it("filters by status", () => {
      const result = executeChatTool(db as any, siteId, "query_tasks", {
        status: "completed",
      });
      expect(result).toContain("No tasks found");
    });
  });

  describe("create_pipeline_item", () => {
    it("creates a new pipeline item", () => {
      const result = executeChatTool(db as any, siteId, "create_pipeline_item", {
        title: "New Article About Testing",
        primaryKeyword: "testing",
        topicCluster: "SEO",
        contentType: "blog_post",
      });
      expect(result).toContain("Created pipeline item");
      expect(result).toContain("New Article About Testing");
      expect(result).toContain("proposed");

      // Verify it's in the DB
      const items = db
        .select()
        .from(pipelineItems)
        .where(eq(pipelineItems.siteId, siteId))
        .all();
      expect(items.length).toBe(3);
    });
  });

  describe("unknown tool", () => {
    it("returns error for unknown tool", () => {
      const result = executeChatTool(db as any, siteId, "nonexistent_tool", {});
      expect(result).toContain("Unknown tool");
    });
  });
});

// Need eq for the create test
import { eq } from "drizzle-orm";
