import { Router } from "express";
import { eq, and, desc } from "drizzle-orm";
import { agents, agentRuns, type Db } from "@sem-agency/db";

const router: Router = Router({ mergeParams: true });

// List agents for a site
router.get("/", (req, res) => {
  const db: Db = (req as any).db;
  const siteId = (req.params as any).siteId;
  const result = db.select().from(agents).where(eq(agents.siteId, siteId)).all();
  res.json({ data: result, total: result.length });
});

// Get single agent
router.get("/:agentId", (req, res) => {
  const db: Db = (req as any).db;
  const agent = db
    .select()
    .from(agents)
    .where(and(eq(agents.siteId, (req.params as any).siteId), eq(agents.id, req.params.agentId)))
    .get();
  if (!agent) return res.status(404).json({ error: "not_found", message: "Agent not found" });
  res.json({ data: agent });
});

// Update agent (status, model, config)
router.patch("/:agentId", (req, res) => {
  const db: Db = (req as any).db;
  const { status, model, config } = req.body;
  const updates: Record<string, any> = {};
  if (status !== undefined) updates.status = status;
  if (model !== undefined) updates.model = model;
  if (config !== undefined) updates.config = JSON.stringify(config);

  db.update(agents)
    .set(updates)
    .where(and(eq(agents.siteId, (req.params as any).siteId), eq(agents.id, req.params.agentId)))
    .run();

  const agent = db.select().from(agents).where(eq(agents.id, req.params.agentId)).get();
  res.json({ data: agent });
});

// Get agent runs
router.get("/:agentId/runs", (req, res) => {
  const db: Db = (req as any).db;
  const limit = parseInt(req.query.limit as string) || 20;
  const result = db
    .select()
    .from(agentRuns)
    .where(and(eq(agentRuns.siteId, (req.params as any).siteId), eq(agentRuns.agentId, req.params.agentId)))
    .orderBy(desc(agentRuns.createdAt))
    .limit(limit)
    .all();
  res.json({ data: result, total: result.length });
});

export { router as agentsRouter };
