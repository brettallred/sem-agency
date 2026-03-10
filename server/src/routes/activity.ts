import { Router } from "express";
import { eq, desc, isNull, isNotNull, and, inArray } from "drizzle-orm";
import { nanoid } from "nanoid";
import { activityLog, type Db } from "@sem-agency/db";

const router: Router = Router({ mergeParams: true });

// List activity for a site
// ?status=active (default) | resolved | all
router.get("/", (req, res) => {
  const db: Db = (req as any).db;
  const limit = parseInt(req.query.limit as string) || 50;
  const status = (req.query.status as string) || "active";
  const siteId = (req.params as any).siteId;

  const conditions = [eq(activityLog.siteId, siteId)];
  if (status === "active") {
    conditions.push(isNull(activityLog.resolvedAt));
  } else if (status === "resolved") {
    conditions.push(isNotNull(activityLog.resolvedAt));
  }

  const result = db
    .select()
    .from(activityLog)
    .where(and(...conditions))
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
  const entry = db
    .select()
    .from(activityLog)
    .where(eq(activityLog.id, id))
    .get();
  res.status(201).json({ data: entry });
});

// Resolve a single activity entry
router.patch("/:entryId", (req, res) => {
  const db: Db = (req as any).db;
  const { entryId } = req.params as any;
  const resolvedAt = req.body.resolvedAt ?? new Date().toISOString();

  db.update(activityLog)
    .set({ resolvedAt: req.body.resolvedAt === null ? null : resolvedAt })
    .where(eq(activityLog.id, entryId))
    .run();

  const entry = db
    .select()
    .from(activityLog)
    .where(eq(activityLog.id, entryId))
    .get();
  res.json({ data: entry });
});

// Bulk resolve activity entries
router.post("/bulk-resolve", (req, res) => {
  const db: Db = (req as any).db;
  const { ids } = req.body as { ids: string[] };

  if (!ids || !Array.isArray(ids) || ids.length === 0) {
    res.status(400).json({ error: "ids array required" });
    return;
  }

  const now = new Date().toISOString();
  db.update(activityLog)
    .set({ resolvedAt: now })
    .where(inArray(activityLog.id, ids))
    .run();

  res.json({ data: { resolved: ids.length } });
});

export { router as activityRouter };
