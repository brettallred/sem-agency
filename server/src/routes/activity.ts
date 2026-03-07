import { Router } from "express";
import { eq, desc } from "drizzle-orm";
import { activityLog, type Db } from "@sem-agency/db";

const router = Router({ mergeParams: true });

// List activity for a site
router.get("/", (req, res) => {
  const db: Db = (req as any).db;
  const limit = parseInt(req.query.limit as string) || 50;
  const result = db
    .select()
    .from(activityLog)
    .where(eq(activityLog.siteId, req.params.siteId))
    .orderBy(desc(activityLog.createdAt))
    .limit(limit)
    .all();
  res.json({ data: result, total: result.length });
});

export { router as activityRouter };
