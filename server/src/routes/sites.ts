import { Router } from "express";
import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { sites, agents, scheduledJobs, type Db } from "@sem-agency/db";
import type { AgentType } from "@sem-agency/shared";

const router: Router = Router();

const DEFAULT_AGENTS: { type: AgentType; name: string; model: string }[] = [
  { type: "strategist", name: "Strategist", model: "opus" },
  { type: "writer", name: "Writer", model: "sonnet" },
  { type: "editor", name: "Editor", model: "opus" },
  { type: "technical_seo", name: "Technical SEO", model: "sonnet" },
  { type: "analytics", name: "Analytics", model: "sonnet" },
  { type: "web_developer", name: "Web Developer", model: "haiku" },
  { type: "link_builder", name: "Link Builder", model: "opus" },
  { type: "link_outreach", name: "Link Outreach", model: "opus" },
  { type: "image_generator", name: "Image Generator", model: "sonnet" },
];

const DEFAULT_JOBS = [
  { jobId: "daily_health_check", taskType: "run_health_check", cron: "0 6 * * *" },
  { jobId: "daily_anomaly_check", taskType: "run_anomaly_check", cron: "0 6 * * *" },
  { jobId: "daily_content_checks", taskType: "run_content_checks", cron: "0 7 * * *" },
  { jobId: "weekly_health_report", taskType: "run_weekly_health_report", cron: "0 8 * * 3" },
  { jobId: "weekly_performance_report", taskType: "run_weekly_performance_report", cron: "0 8 * * 5" },
  { jobId: "monthly_full_audit", taskType: "run_full_audit", cron: "0 8 1 * *" },
  { jobId: "monthly_report", taskType: "run_monthly_report", cron: "0 9 1 * *" },
  { jobId: "strategy_pool_check", taskType: "generate_strategy", cron: "0 * * * *" },
  { jobId: "discover_link_prospects", taskType: "discover_link_prospects", cron: "0 3 * * *" },
  { jobId: "weekly_competitor_analysis", taskType: "run_competitor_analysis", cron: "0 9 * * 1" },
  { jobId: "follow_up_check", taskType: "follow_up_outreach", cron: "0 */6 * * *" },
];

// List all sites
router.get("/", async (req, res) => {
  const db: Db = (req as any).db;
  const allSites = db.select().from(sites).all();
  res.json({ data: allSites, total: allSites.length });
});

// Get single site
router.get("/:id", async (req, res) => {
  const db: Db = (req as any).db;
  const site = db.select().from(sites).where(eq(sites.id, req.params.id)).get();
  if (!site) return res.status(404).json({ error: "not_found", message: "Site not found" });
  res.json({ data: site });
});

// Create site (bootstraps agents + scheduled jobs)
router.post("/", async (req, res) => {
  const db: Db = (req as any).db;
  const { name, domain } = req.body;

  if (!name || !domain) {
    return res.status(400).json({ error: "validation", message: "name and domain are required" });
  }

  const siteId = nanoid();
  db.insert(sites).values({
    id: siteId,
    name,
    domain,
    status: "setup",
  }).run();

  // Bootstrap default agents
  for (const a of DEFAULT_AGENTS) {
    db.insert(agents).values({
      id: nanoid(),
      siteId,
      type: a.type,
      name: a.name,
      model: a.model,
      status: "active",
    }).run();
  }

  // Bootstrap scheduled jobs
  for (const j of DEFAULT_JOBS) {
    db.insert(scheduledJobs).values({
      id: nanoid(),
      siteId,
      jobId: j.jobId,
      taskType: j.taskType,
      cronExpression: j.cron,
      enabled: true,
    }).run();
  }

  const site = db.select().from(sites).where(eq(sites.id, siteId)).get();
  res.status(201).json({ data: site });
});

// Update site
router.patch("/:id", async (req, res) => {
  const db: Db = (req as any).db;
  const { name, domain, status, contentPolicy, publishingInstructions, competitors, topicClusters, targetProposedBriefs } = req.body;

  const updates: Record<string, any> = { updatedAt: new Date().toISOString() };
  if (name !== undefined) updates.name = name;
  if (domain !== undefined) updates.domain = domain;
  if (status !== undefined) updates.status = status;
  if (contentPolicy !== undefined) updates.contentPolicy = contentPolicy;
  if (publishingInstructions !== undefined) updates.publishingInstructions = publishingInstructions;
  if (competitors !== undefined) updates.competitors = JSON.stringify(competitors);
  if (topicClusters !== undefined) updates.topicClusters = JSON.stringify(topicClusters);
  if (targetProposedBriefs !== undefined) updates.targetProposedBriefs = targetProposedBriefs;

  db.update(sites).set(updates).where(eq(sites.id, req.params.id)).run();
  const site = db.select().from(sites).where(eq(sites.id, req.params.id)).get();
  res.json({ data: site });
});

// Delete site
router.delete("/:id", async (req, res) => {
  const db: Db = (req as any).db;
  db.delete(sites).where(eq(sites.id, req.params.id)).run();
  res.json({ data: { deleted: true } });
});

export { router as sitesRouter };
