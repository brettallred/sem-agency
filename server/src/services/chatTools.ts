import { eq, and, desc, sql, like } from "drizzle-orm";
import {
  sites,
  agents,
  agentRuns,
  pipelineItems,
  tasks,
  technicalIssues,
  reports,
  linkProspects,
  outreachCampaigns,
  activityLog,
  type Db,
} from "@sem-agency/db";

export const CHAT_TOOLS = [
  {
    name: "get_site_overview",
    description:
      "Get a high-level overview of the site: pipeline item counts by state, agent statuses, open issues, and pending tasks.",
    input_schema: {
      type: "object" as const,
      properties: {},
      required: [] as string[],
    },
  },
  {
    name: "query_pipeline",
    description:
      "Search pipeline items (content briefs/articles). Filter by state, keyword in title, or content type. Returns title, state, keyword, content type, and dates.",
    input_schema: {
      type: "object" as const,
      properties: {
        state: {
          type: "string",
          description:
            "Filter by pipeline state: proposed, approved, in_writing, in_review, revision_needed, cmo_review, ready_to_publish, published, rejected",
        },
        keyword: {
          type: "string",
          description: "Search keyword to match against title or primary keyword",
        },
        contentType: {
          type: "string",
          description: "Filter by content type: blog_post, guide, pillar_page, resource_page, landing_page",
        },
        limit: {
          type: "number",
          description: "Max results to return (default 20)",
        },
      },
      required: [] as string[],
    },
  },
  {
    name: "get_pipeline_item",
    description:
      "Get full details for a single pipeline item, including brief data, draft data, and review data.",
    input_schema: {
      type: "object" as const,
      properties: {
        itemId: { type: "string", description: "The pipeline item ID" },
      },
      required: ["itemId"],
    },
  },
  {
    name: "query_agents",
    description:
      "List all agents for this site with their status, model, and last heartbeat time.",
    input_schema: {
      type: "object" as const,
      properties: {},
      required: [] as string[],
    },
  },
  {
    name: "query_issues",
    description:
      "List technical SEO issues. Filter by severity or status.",
    input_schema: {
      type: "object" as const,
      properties: {
        severity: {
          type: "string",
          description: "Filter by severity: critical, high, medium, low",
        },
        status: {
          type: "string",
          description: "Filter by status: open, in_progress, resolved, ignored",
        },
        limit: {
          type: "number",
          description: "Max results (default 20)",
        },
      },
      required: [] as string[],
    },
  },
  {
    name: "query_reports",
    description:
      "List reports. Filter by report type.",
    input_schema: {
      type: "object" as const,
      properties: {
        reportType: {
          type: "string",
          description: "Filter: weekly_health, weekly_performance, monthly, full_audit",
        },
        limit: {
          type: "number",
          description: "Max results (default 10)",
        },
      },
      required: [] as string[],
    },
  },
  {
    name: "query_link_prospects",
    description:
      "List link building prospects. Filter by state or minimum domain rating.",
    input_schema: {
      type: "object" as const,
      properties: {
        state: {
          type: "string",
          description:
            "Filter by state: discovered, qualified, outreach_drafted, cmo_approved, sent, follow_up, won, lost",
        },
        minDr: {
          type: "number",
          description: "Minimum domain rating filter",
        },
        limit: {
          type: "number",
          description: "Max results (default 20)",
        },
      },
      required: [] as string[],
    },
  },
  {
    name: "query_activity",
    description:
      "Get recent activity log entries showing what agents and users have done.",
    input_schema: {
      type: "object" as const,
      properties: {
        limit: {
          type: "number",
          description: "Max results (default 20)",
        },
      },
      required: [] as string[],
    },
  },
  {
    name: "create_pipeline_item",
    description:
      "Create a new content brief in the pipeline with 'proposed' state.",
    input_schema: {
      type: "object" as const,
      properties: {
        title: { type: "string", description: "Article title" },
        primaryKeyword: { type: "string", description: "Primary SEO keyword" },
        topicCluster: { type: "string", description: "Topic cluster name" },
        contentType: {
          type: "string",
          description: "Content type: blog_post, guide, pillar_page, resource_page, landing_page",
        },
        searchIntent: {
          type: "string",
          description: "Search intent: informational, commercial, transactional, navigational",
        },
      },
      required: ["title", "primaryKeyword"],
    },
  },
  {
    name: "query_tasks",
    description:
      "List tasks in the work queue. Filter by status.",
    input_schema: {
      type: "object" as const,
      properties: {
        status: {
          type: "string",
          description: "Filter by status: pending, claimed, completed, failed",
        },
        limit: {
          type: "number",
          description: "Max results (default 20)",
        },
      },
      required: [] as string[],
    },
  },
] as const;

export function executeChatTool(
  db: Db,
  siteId: string,
  toolName: string,
  input: Record<string, unknown>
): string {
  switch (toolName) {
    case "get_site_overview":
      return getSiteOverview(db, siteId);
    case "query_pipeline":
      return queryPipeline(db, siteId, input);
    case "get_pipeline_item":
      return getPipelineItem(db, siteId, input.itemId as string);
    case "query_agents":
      return queryAgents(db, siteId);
    case "query_issues":
      return queryIssues(db, siteId, input);
    case "query_reports":
      return queryReports(db, siteId, input);
    case "query_link_prospects":
      return queryLinkProspects(db, siteId, input);
    case "query_activity":
      return queryActivity(db, siteId, input);
    case "create_pipeline_item":
      return createPipelineItem(db, siteId, input);
    case "query_tasks":
      return queryTasks(db, siteId, input);
    default:
      return `Unknown tool: ${toolName}`;
  }
}

function getSiteOverview(db: Db, siteId: string): string {
  const site = db.select().from(sites).where(eq(sites.id, siteId)).get();
  if (!site) return "Site not found.";

  // Pipeline counts by state
  const pipelineCounts = db
    .select({
      state: pipelineItems.currentState,
      count: sql<number>`count(*)`,
    })
    .from(pipelineItems)
    .where(eq(pipelineItems.siteId, siteId))
    .groupBy(pipelineItems.currentState)
    .all();

  const pipelineStr = pipelineCounts
    .map((r) => `  ${r.state}: ${r.count}`)
    .join("\n");

  // Agent statuses
  const agentList = db
    .select()
    .from(agents)
    .where(eq(agents.siteId, siteId))
    .all();
  const agentStr = agentList
    .map((a) => `  ${a.name} (${a.type}): ${a.status}, model=${a.model}`)
    .join("\n");

  // Open issues count by severity
  const issueCounts = db
    .select({
      severity: technicalIssues.severity,
      count: sql<number>`count(*)`,
    })
    .from(technicalIssues)
    .where(
      and(
        eq(technicalIssues.siteId, siteId),
        eq(technicalIssues.status, "open")
      )
    )
    .groupBy(technicalIssues.severity)
    .all();
  const issueStr = issueCounts
    .map((r) => `  ${r.severity}: ${r.count}`)
    .join("\n");

  // Pending tasks
  const pendingTasks = db
    .select({ count: sql<number>`count(*)` })
    .from(tasks)
    .where(and(eq(tasks.siteId, siteId), eq(tasks.status, "pending")))
    .get();

  return `Site: ${site.name} (${site.domain})
Status: ${site.status}

Pipeline Items:
${pipelineStr || "  (none)"}

Agents:
${agentStr || "  (none)"}

Open Issues by Severity:
${issueStr || "  (none)"}

Pending Tasks: ${pendingTasks?.count ?? 0}`;
}

function queryPipeline(
  db: Db,
  siteId: string,
  input: Record<string, unknown>
): string {
  const limit = (input.limit as number) || 20;
  let results = db
    .select()
    .from(pipelineItems)
    .where(eq(pipelineItems.siteId, siteId))
    .orderBy(desc(pipelineItems.createdAt))
    .all();

  if (input.state) {
    results = results.filter((r) => r.currentState === input.state);
  }
  if (input.keyword) {
    const kw = (input.keyword as string).toLowerCase();
    results = results.filter(
      (r) =>
        r.title.toLowerCase().includes(kw) ||
        r.primaryKeyword.toLowerCase().includes(kw)
    );
  }
  if (input.contentType) {
    results = results.filter((r) => r.contentType === input.contentType);
  }

  results = results.slice(0, limit);

  if (results.length === 0) return "No pipeline items found matching the criteria.";

  const lines = results.map(
    (r) =>
      `- [${r.currentState}] "${r.title}" (keyword: ${r.primaryKeyword}, type: ${r.contentType}, id: ${r.id})`
  );
  return `Found ${results.length} pipeline items:\n${lines.join("\n")}`;
}

function getPipelineItem(db: Db, siteId: string, itemId: string): string {
  const item = db
    .select()
    .from(pipelineItems)
    .where(and(eq(pipelineItems.siteId, siteId), eq(pipelineItems.id, itemId)))
    .get();

  if (!item) return "Pipeline item not found.";

  let result = `Title: ${item.title}
ID: ${item.id}
State: ${item.currentState}
Primary Keyword: ${item.primaryKeyword}
Secondary Keywords: ${item.secondaryKeywords}
Search Intent: ${item.searchIntent}
Buyer Journey: ${item.buyerJourneyStage}
Topic Cluster: ${item.topicCluster}
Content Type: ${item.contentType}
Priority Score: ${item.priorityScore}
Revision Count: ${item.revisionCount}
Published URL: ${item.publishedUrl || "(not published)"}
Created: ${item.createdAt}`;

  if (item.briefData) result += `\n\nBrief Data:\n${item.briefData}`;
  if (item.draftData) result += `\n\nDraft Data:\n${item.draftData}`;
  if (item.reviewData) result += `\n\nReview Data:\n${item.reviewData}`;

  return result;
}

function queryAgents(db: Db, siteId: string): string {
  const agentList = db
    .select()
    .from(agents)
    .where(eq(agents.siteId, siteId))
    .all();

  if (agentList.length === 0) return "No agents found.";

  const lines = agentList.map((a) => {
    const lastRun = db
      .select()
      .from(agentRuns)
      .where(eq(agentRuns.agentId, a.id))
      .orderBy(desc(agentRuns.createdAt))
      .limit(1)
      .get();

    let line = `- ${a.name} (${a.type}): status=${a.status}, model=${a.model}`;
    if (a.lastHeartbeatAt) line += `, last heartbeat: ${a.lastHeartbeatAt}`;
    if (lastRun) line += `, last run: ${lastRun.status} (${lastRun.taskType})`;
    return line;
  });

  return `${agentList.length} agents:\n${lines.join("\n")}`;
}

function queryIssues(
  db: Db,
  siteId: string,
  input: Record<string, unknown>
): string {
  const limit = (input.limit as number) || 20;
  let results = db
    .select()
    .from(technicalIssues)
    .where(eq(technicalIssues.siteId, siteId))
    .orderBy(desc(technicalIssues.createdAt))
    .all();

  if (input.severity) {
    results = results.filter((r) => r.severity === input.severity);
  }
  if (input.status) {
    results = results.filter((r) => r.status === input.status);
  }

  results = results.slice(0, limit);

  if (results.length === 0) return "No issues found matching the criteria.";

  const lines = results.map(
    (r) =>
      `- [${r.severity}/${r.status}] ${r.issue} (category: ${r.category}, id: ${r.id})`
  );
  return `Found ${results.length} issues:\n${lines.join("\n")}`;
}

function queryReports(
  db: Db,
  siteId: string,
  input: Record<string, unknown>
): string {
  const limit = (input.limit as number) || 10;
  let results = db
    .select()
    .from(reports)
    .where(eq(reports.siteId, siteId))
    .orderBy(desc(reports.createdAt))
    .all();

  if (input.reportType) {
    results = results.filter((r) => r.reportType === input.reportType);
  }

  results = results.slice(0, limit);

  if (results.length === 0) return "No reports found.";

  const lines = results.map((r) => {
    const contentPreview = r.content.substring(0, 200);
    return `- [${r.reportType}] ${r.reportDate} (id: ${r.id})\n  ${contentPreview}...`;
  });
  return `Found ${results.length} reports:\n${lines.join("\n")}`;
}

function queryLinkProspects(
  db: Db,
  siteId: string,
  input: Record<string, unknown>
): string {
  const limit = (input.limit as number) || 20;
  let results = db
    .select()
    .from(linkProspects)
    .where(eq(linkProspects.siteId, siteId))
    .orderBy(desc(linkProspects.createdAt))
    .all();

  if (input.state) {
    results = results.filter((r) => r.state === input.state);
  }
  if (input.minDr) {
    results = results.filter(
      (r) => r.domainRating !== null && r.domainRating >= (input.minDr as number)
    );
  }

  results = results.slice(0, limit);

  if (results.length === 0) return "No link prospects found.";

  const lines = results.map(
    (r) =>
      `- ${r.domain} (DR: ${r.domainRating ?? "?"}, traffic: ${r.monthlyTraffic ?? "?"}, state: ${r.state}, id: ${r.id})`
  );
  return `Found ${results.length} prospects:\n${lines.join("\n")}`;
}

function queryActivity(
  db: Db,
  siteId: string,
  input: Record<string, unknown>
): string {
  const limit = (input.limit as number) || 20;
  const results = db
    .select()
    .from(activityLog)
    .where(eq(activityLog.siteId, siteId))
    .orderBy(desc(activityLog.createdAt))
    .limit(limit)
    .all();

  if (results.length === 0) return "No activity found.";

  const lines = results.map(
    (r) =>
      `- [${r.createdAt}] ${r.actor} (${r.actorType}): ${r.action} on ${r.entityType}${r.entityId ? ` #${r.entityId}` : ""}`
  );
  return `Recent activity (${results.length} entries):\n${lines.join("\n")}`;
}

function createPipelineItem(
  db: Db,
  siteId: string,
  input: Record<string, unknown>
): string {
  const { nanoid } = require("nanoid") as typeof import("nanoid");
  const id = nanoid();
  const briefId = nanoid(8);

  db.insert(pipelineItems)
    .values({
      id,
      siteId,
      briefId,
      title: input.title as string,
      primaryKeyword: (input.primaryKeyword as string) || "",
      secondaryKeywords: "[]",
      searchIntent: (input.searchIntent as string) || "informational",
      buyerJourneyStage: "awareness",
      topicCluster: (input.topicCluster as string) || "",
      contentType: ((input.contentType as string) || "blog_post") as "blog_post" | "guide" | "pillar_page" | "resource_page" | "landing_page",
      currentState: "proposed",
      priorityScore: 0,
      proposedAt: new Date().toISOString(),
    })
    .run();

  return `Created pipeline item "${input.title}" (id: ${id}) in "proposed" state.`;
}

function queryTasks(
  db: Db,
  siteId: string,
  input: Record<string, unknown>
): string {
  const limit = (input.limit as number) || 20;
  let results = db
    .select()
    .from(tasks)
    .where(eq(tasks.siteId, siteId))
    .orderBy(desc(tasks.createdAt))
    .all();

  if (input.status) {
    results = results.filter((r) => r.status === input.status);
  }

  results = results.slice(0, limit);

  if (results.length === 0) return "No tasks found.";

  const lines = results.map(
    (r) =>
      `- [${r.status}] ${r.taskType} (priority: ${r.priority}, id: ${r.id}, created: ${r.createdAt})`
  );
  return `Found ${results.length} tasks:\n${lines.join("\n")}`;
}
