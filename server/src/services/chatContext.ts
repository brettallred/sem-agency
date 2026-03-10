import { eq, and, desc, sql } from "drizzle-orm";
import {
  agents,
  agentRuns,
  pipelineItems,
  tasks,
  technicalIssues,
  reports,
  linkProspects,
  activityLog,
  type Db,
} from "@sem-agency/db";

/**
 * Pre-fetch all relevant site data and format it as context for the chat prompt.
 * This replaces the tool-use pattern — data is injected directly into the prompt.
 */
export function buildSiteDataContext(db: Db, siteId: string): string {
  const sections: string[] = [];

  // Pipeline overview
  const pipelineCounts = db
    .select({
      state: pipelineItems.currentState,
      count: sql<number>`count(*)`,
    })
    .from(pipelineItems)
    .where(eq(pipelineItems.siteId, siteId))
    .groupBy(pipelineItems.currentState)
    .all();

  const pipelineTotal = pipelineCounts.reduce((sum, r) => sum + r.count, 0);
  sections.push(`## Pipeline Overview (${pipelineTotal} total)\n\n` +
    pipelineCounts.map((r) => `- **${r.state}:** ${r.count}`).join("\n"));

  // Recent pipeline items (last 20)
  const recentPipeline = db
    .select({
      id: pipelineItems.id,
      title: pipelineItems.title,
      primaryKeyword: pipelineItems.primaryKeyword,
      currentState: pipelineItems.currentState,
      contentType: pipelineItems.contentType,
      topicCluster: pipelineItems.topicCluster,
      priorityScore: pipelineItems.priorityScore,
      publishedUrl: pipelineItems.publishedUrl,
      createdAt: pipelineItems.createdAt,
    })
    .from(pipelineItems)
    .where(eq(pipelineItems.siteId, siteId))
    .orderBy(desc(pipelineItems.createdAt))
    .limit(25)
    .all();

  if (recentPipeline.length > 0) {
    sections.push(`## Pipeline Items\n\n` +
      recentPipeline
        .map(
          (r) =>
            `- [${r.currentState}] "${r.title}" — keyword: ${r.primaryKeyword}, type: ${r.contentType}, cluster: ${r.topicCluster}${r.publishedUrl ? `, url: ${r.publishedUrl}` : ""} (id: ${r.id})`
        )
        .join("\n"));
  }

  // Agents
  const agentList = db
    .select()
    .from(agents)
    .where(eq(agents.siteId, siteId))
    .all();

  if (agentList.length > 0) {
    const agentLines = agentList.map((a) => {
      const lastRun = db
        .select()
        .from(agentRuns)
        .where(eq(agentRuns.agentId, a.id))
        .orderBy(desc(agentRuns.createdAt))
        .limit(1)
        .get();

      let line = `- **${a.name}** (${a.type}): status=${a.status}, model=${a.model}`;
      if (a.lastHeartbeatAt) line += `, last heartbeat: ${a.lastHeartbeatAt}`;
      if (lastRun) line += `, last run: ${lastRun.status} (${lastRun.taskType})`;
      return line;
    });
    sections.push(`## Agents (${agentList.length})\n\n` + agentLines.join("\n"));
  }

  // Technical issues
  const openIssues = db
    .select()
    .from(technicalIssues)
    .where(and(eq(technicalIssues.siteId, siteId), eq(technicalIssues.status, "open")))
    .orderBy(desc(technicalIssues.createdAt))
    .limit(15)
    .all();

  if (openIssues.length > 0) {
    sections.push(`## Open Technical Issues (${openIssues.length})\n\n` +
      openIssues
        .map((r) => `- [${r.severity}] ${r.issue} — category: ${r.category} (id: ${r.id})`)
        .join("\n"));
  }

  // Pending tasks
  const pendingTasks = db
    .select()
    .from(tasks)
    .where(and(eq(tasks.siteId, siteId), eq(tasks.status, "pending")))
    .orderBy(desc(tasks.priority))
    .limit(10)
    .all();

  if (pendingTasks.length > 0) {
    sections.push(`## Pending Tasks (${pendingTasks.length})\n\n` +
      pendingTasks
        .map((r) => `- ${r.taskType} (priority: ${r.priority}, id: ${r.id})`)
        .join("\n"));
  }

  // Recent reports
  const recentReports = db
    .select()
    .from(reports)
    .where(eq(reports.siteId, siteId))
    .orderBy(desc(reports.createdAt))
    .limit(5)
    .all();

  if (recentReports.length > 0) {
    sections.push(`## Recent Reports\n\n` +
      recentReports
        .map((r) => `- [${r.reportType}] ${r.reportDate}: ${r.content.substring(0, 200)}...`)
        .join("\n\n"));
  }

  // Link prospects summary
  const prospectCounts = db
    .select({
      state: linkProspects.state,
      count: sql<number>`count(*)`,
    })
    .from(linkProspects)
    .where(eq(linkProspects.siteId, siteId))
    .groupBy(linkProspects.state)
    .all();

  if (prospectCounts.length > 0) {
    const prospectTotal = prospectCounts.reduce((sum, r) => sum + r.count, 0);
    sections.push(`## Link Prospects (${prospectTotal} total)\n\n` +
      prospectCounts.map((r) => `- **${r.state}:** ${r.count}`).join("\n"));
  }

  // Recent activity
  const recentActivity = db
    .select()
    .from(activityLog)
    .where(eq(activityLog.siteId, siteId))
    .orderBy(desc(activityLog.createdAt))
    .limit(10)
    .all();

  if (recentActivity.length > 0) {
    sections.push(`## Recent Activity\n\n` +
      recentActivity
        .map((r) => `- [${r.createdAt}] ${r.actor} (${r.actorType}): ${r.action}`)
        .join("\n"));
  }

  return `# Current Site Data\n\n${sections.join("\n\n")}`;
}
