import { Router } from "express";
import { eq, and, desc } from "drizzle-orm";
import { nanoid } from "nanoid";
import { technicalIssues, type Db } from "@sem-agency/db";

const router: Router = Router({ mergeParams: true });

// List technical issues
router.get("/", (req, res) => {
  const db: Db = (req as any).db;
  const siteId = (req.params as any).siteId;
  const status = req.query.status as string | undefined;

  let result;
  if (status) {
    result = db
      .select()
      .from(technicalIssues)
      .where(and(eq(technicalIssues.siteId, siteId), eq(technicalIssues.status, status as any)))
      .orderBy(desc(technicalIssues.createdAt))
      .all();
  } else {
    result = db
      .select()
      .from(technicalIssues)
      .where(eq(technicalIssues.siteId, siteId))
      .orderBy(desc(technicalIssues.createdAt))
      .all();
  }
  res.json({ data: result, total: result.length });
});

// Create issue
router.post("/", (req, res) => {
  const db: Db = (req as any).db;
  const id = nanoid();
  db.insert(technicalIssues)
    .values({
      id,
      siteId: (req.params as any).siteId,
      issue: req.body.issue,
      severity: req.body.severity,
      category: req.body.category,
      affectedUrls: JSON.stringify(req.body.affectedUrls || []),
      recommendation: req.body.recommendation || null,
    })
    .run();
  const issue = db.select().from(technicalIssues).where(eq(technicalIssues.id, id)).get();
  res.status(201).json({ data: issue });
});

// Update issue
router.patch("/:issueId", (req, res) => {
  const db: Db = (req as any).db;
  const updates: Record<string, any> = {};
  if (req.body.status !== undefined) updates.status = req.body.status;
  if (req.body.recommendation !== undefined) updates.recommendation = req.body.recommendation;
  if (req.body.status === "resolved") updates.resolvedAt = new Date().toISOString();

  db.update(technicalIssues).set(updates).where(eq(technicalIssues.id, req.params.issueId)).run();
  const issue = db.select().from(technicalIssues).where(eq(technicalIssues.id, req.params.issueId)).get();
  res.json({ data: issue });
});

export { router as issuesRouter };
