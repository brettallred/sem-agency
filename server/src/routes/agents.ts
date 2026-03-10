import { Router } from "express";
import { eq, and, desc } from "drizzle-orm";
import { nanoid } from "nanoid";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { agents, agentRuns, type Db } from "@sem-agency/db";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const router: Router = Router({ mergeParams: true });

// List agents for a site
router.get("/", (req, res) => {
  const db: Db = (req as any).db;
  const siteId = (req.params as any).siteId;
  const result = db.select().from(agents).where(eq(agents.siteId, siteId)).all();
  res.json({ data: result, total: result.length });
});

// Create agent (for adding new agent types to existing sites)
router.post("/", (req, res) => {
  const db: Db = (req as any).db;
  const siteId = (req.params as any).siteId;
  const { type, name, model, status } = req.body;
  if (!type || !name) {
    return res.status(400).json({ error: "validation", message: "type and name are required" });
  }
  // Check for duplicate
  const existing = db
    .select()
    .from(agents)
    .where(and(eq(agents.siteId, siteId), eq(agents.type, type as any)))
    .get();
  if (existing) {
    return res.json({ data: existing }); // Idempotent — return existing
  }
  const id = nanoid();
  db.insert(agents).values({
    id,
    siteId,
    type,
    name,
    model: model || "sonnet",
    status: status || "active",
  }).run();
  const agent = db.select().from(agents).where(eq(agents.id, id)).get();
  res.status(201).json({ data: agent });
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

// Get base prompt template for an agent
router.get("/:agentId/prompt", (req, res) => {
  const db: Db = (req as any).db;
  const agent = db
    .select()
    .from(agents)
    .where(and(eq(agents.siteId, (req.params as any).siteId), eq(agents.id, req.params.agentId)))
    .get();
  if (!agent) return res.status(404).json({ error: "not_found", message: "Agent not found" });

  const promptsDir = path.resolve(__dirname, "../../prompts");
  const promptFile = path.join(promptsDir, `${agent.type}.md`);
  const basePrompt = fs.existsSync(promptFile)
    ? fs.readFileSync(promptFile, "utf-8")
    : `You are the ${agent.name} agent. Complete the assigned task.`;

  const config = JSON.parse(agent.config || "{}");
  const customPrompt: string | null = config.customPrompt ?? null;

  res.json({ data: { basePrompt, customPrompt } });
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
