import { Router } from "express";
import { eq, and, desc } from "drizzle-orm";
import { nanoid } from "nanoid";
import { reports, performanceLogs, competitorSnapshots, type Db } from "@sem-agency/db";

const router: Router = Router({ mergeParams: true });

// List reports
router.get("/", (req, res) => {
  const db: Db = (req as any).db;
  const type = req.query.type as string | undefined;
  const limit = parseInt(req.query.limit as string) || 20;

  let result;
  if (type) {
    result = db
      .select()
      .from(reports)
      .where(and(eq(reports.siteId, (req.params as any).siteId), eq(reports.reportType, type as any)))
      .orderBy(desc(reports.createdAt))
      .limit(limit)
      .all();
  } else {
    result = db
      .select()
      .from(reports)
      .where(eq(reports.siteId, (req.params as any).siteId))
      .orderBy(desc(reports.createdAt))
      .limit(limit)
      .all();
  }
  res.json({ data: result, total: result.length });
});

// Create report
router.post("/", (req, res) => {
  const db: Db = (req as any).db;
  const id = nanoid();
  db.insert(reports)
    .values({
      id,
      siteId: (req.params as any).siteId,
      reportType: req.body.reportType,
      reportDate: req.body.reportDate || new Date().toISOString().split("T")[0],
      metrics: JSON.stringify(req.body.metrics || {}),
      content: req.body.content || "",
    })
    .run();
  const report = db.select().from(reports).where(eq(reports.id, id)).get();
  res.status(201).json({ data: report });
});

// Create performance log
router.post("/performance", (req, res) => {
  const db: Db = (req as any).db;
  const id = nanoid();
  db.insert(performanceLogs)
    .values({
      id,
      siteId: (req.params as any).siteId,
      pipelineItemId: req.body.pipelineItemId || null,
      articleTitle: req.body.articleTitle,
      keyword: req.body.keyword,
      checkType: req.body.checkType || "30d",
      metrics: JSON.stringify(req.body.metrics || {}),
      classification: req.body.classification || "on_track",
    })
    .run();
  const log = db.select().from(performanceLogs).where(eq(performanceLogs.id, id)).get();
  res.status(201).json({ data: log });
});

// Performance logs
router.get("/performance", (req, res) => {
  const db: Db = (req as any).db;
  const result = db
    .select()
    .from(performanceLogs)
    .where(eq(performanceLogs.siteId, (req.params as any).siteId))
    .orderBy(desc(performanceLogs.createdAt))
    .limit(50)
    .all();
  res.json({ data: result, total: result.length });
});

// Competitor snapshots
router.get("/competitors", (req, res) => {
  const db: Db = (req as any).db;
  const result = db
    .select()
    .from(competitorSnapshots)
    .where(eq(competitorSnapshots.siteId, (req.params as any).siteId))
    .orderBy(desc(competitorSnapshots.snapshotDate))
    .limit(50)
    .all();
  res.json({ data: result, total: result.length });
});

export { router as reportsRouter };
