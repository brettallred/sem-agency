import { Router } from "express";
import { eq, desc } from "drizzle-orm";
import { nanoid } from "nanoid";
import { activityLog, type Db } from "@sem-agency/db";

const router: Router = Router({ mergeParams: true });

// List activity for a site
router.get("/", (req, res) => {
  const db: Db = (req as any).db;
  const limit = parseInt(req.query.limit as string) || 50;
  const result = db
    .select()
    .from(activityLog)
    .where(eq(activityLog.siteId, (req.params as any).siteId))
    .orderBy(desc(activityLog.createdAt))
    .limit(limit)
    .all();
  res.json({ data: result, total: result.length });
});

// Create activity entry (used by agents via API)
router.post("/", (req, res) => {
  const db: Db = (req as any).db;
  const id = nanoid();
  db.insert(activityLog)
    .values({
      id,
      siteId: (req.params as any).siteId,
      actor: req.body.actor || "unknown",
      actorType: req.body.actorType || "agent",
      action: req.body.action || "",
      entityType: req.body.entityType || "",
      entityId: req.body.entityId || null,
      details: req.body.details ? JSON.stringify(req.body.details) : null,
    })
    .run();
  const entry = db.select().from(activityLog).where(eq(activityLog.id, id)).get();
  res.status(201).json({ data: entry });
});

export { router as activityRouter };
