import { Router } from "express";
import { eq, and, desc } from "drizzle-orm";
import { nanoid } from "nanoid";
import { pipelineItems, contentRequests, tasks, type Db } from "@sem-agency/db";

const router: Router = Router({ mergeParams: true });

// List pipeline items for a site
router.get("/", (req, res) => {
  const db: Db = (req as any).db;
  const siteId = (req.params as any).siteId;
  const state = req.query.state as string | undefined;

  let query = db.select().from(pipelineItems).where(eq(pipelineItems.siteId, siteId));
  if (state) {
    query = db
      .select()
      .from(pipelineItems)
      .where(and(eq(pipelineItems.siteId, siteId), eq(pipelineItems.currentState, state as any)));
  }

  const result = query.orderBy(desc(pipelineItems.createdAt)).all();
  res.json({ data: result, total: result.length });
});

// Get single pipeline item
router.get("/:itemId", (req, res) => {
  const db: Db = (req as any).db;
  const item = db
    .select()
    .from(pipelineItems)
    .where(and(eq(pipelineItems.siteId, (req.params as any).siteId), eq(pipelineItems.id, req.params.itemId)))
    .get();
  if (!item) return res.status(404).json({ error: "not_found", message: "Pipeline item not found" });
  res.json({ data: item });
});

// Create pipeline item (manual brief)
router.post("/", (req, res) => {
  const db: Db = (req as any).db;
  const siteId = (req.params as any).siteId;
  const id = nanoid();
  const briefId = nanoid(8);

  db.insert(pipelineItems)
    .values({
      id,
      siteId,
      briefId,
      title: req.body.title,
      primaryKeyword: req.body.primaryKeyword || "",
      secondaryKeywords: JSON.stringify(req.body.secondaryKeywords || []),
      searchIntent: req.body.searchIntent || "informational",
      buyerJourneyStage: req.body.buyerJourneyStage || "awareness",
      topicCluster: req.body.topicCluster || "",
      contentType: req.body.contentType || "blog_post",
      currentState: "proposed",
      priorityScore: req.body.priorityScore || 0,
      briefData: req.body.briefData ? JSON.stringify(req.body.briefData) : null,
      targetPublishDate: req.body.targetPublishDate || null,
      proposedAt: new Date().toISOString(),
    })
    .run();

  const item = db.select().from(pipelineItems).where(eq(pipelineItems.id, id)).get();
  res.status(201).json({ data: item });
});

// Update pipeline item state (approve, reject, etc.)
router.patch("/:itemId", (req, res) => {
  const db: Db = (req as any).db;
  const siteId = (req.params as any).siteId;
  const { itemId } = req.params;
  const updates: Record<string, any> = { updatedAt: new Date().toISOString() };

  // Copy over allowed fields
  const allowedFields = [
    "title", "primaryKeyword", "currentState", "priorityScore",
    "briefData", "draftData", "reviewData", "revisionCount",
    "targetPublishDate", "publishedUrl", "contentType", "topicCluster",
    "searchIntent", "buyerJourneyStage", "secondaryKeywords",
  ];

  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      const value = req.body[field];
      updates[field] = typeof value === "object" ? JSON.stringify(value) : value;
    }
  }

  // Set timestamp for state transitions
  if (req.body.currentState) {
    const now = new Date().toISOString();
    const stateTimestamps: Record<string, string> = {
      approved: "approvedAt",
      in_writing: "writingStartedAt",
      in_review: "reviewStartedAt",
      cmo_review: "cmoReviewAt",
      published: "publishedAt",
    };
    const tsField = stateTimestamps[req.body.currentState];
    if (tsField) updates[tsField] = now;

    // Auto-enqueue tasks on state transitions
    if (req.body.currentState === "approved") {
      db.insert(tasks).values({
        id: nanoid(),
        siteId,
        taskType: "write_article",
        payload: JSON.stringify({ pipelineItemId: itemId }),
        priority: 2,
      }).run();
    } else if (req.body.currentState === "in_review" || req.body.currentState === "revision_needed") {
      db.insert(tasks).values({
        id: nanoid(),
        siteId,
        taskType: "edit_article",
        payload: JSON.stringify({ pipelineItemId: itemId }),
        priority: 2,
      }).run();
    } else if (req.body.currentState === "ready_to_publish") {
      db.insert(tasks).values({
        id: nanoid(),
        siteId,
        taskType: "publish_article",
        payload: JSON.stringify({ pipelineItemId: itemId }),
        priority: 3,
      }).run();
    }
  }

  db.update(pipelineItems).set(updates).where(eq(pipelineItems.id, itemId)).run();
  const item = db.select().from(pipelineItems).where(eq(pipelineItems.id, itemId)).get();
  res.json({ data: item });
});

// Content requests
router.get("/content-requests", (req, res) => {
  const db: Db = (req as any).db;
  const result = db
    .select()
    .from(contentRequests)
    .where(eq(contentRequests.siteId, (req.params as any).siteId))
    .orderBy(desc(contentRequests.createdAt))
    .all();
  res.json({ data: result, total: result.length });
});

export { router as pipelineRouter };
