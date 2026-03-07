import { Router } from "express";
import { eq, and, desc } from "drizzle-orm";
import { nanoid } from "nanoid";
import { tasks, type Db } from "@sem-agency/db";

const router: Router = Router({ mergeParams: true });

// List tasks for a site
router.get("/", (req, res) => {
  const db: Db = (req as any).db;
  const siteId = (req.params as any).siteId;
  const status = req.query.status as string | undefined;
  const limit = parseInt(req.query.limit as string) || 50;

  let result;
  if (status) {
    result = db
      .select()
      .from(tasks)
      .where(and(eq(tasks.siteId, siteId), eq(tasks.status, status as any)))
      .orderBy(desc(tasks.createdAt))
      .limit(limit)
      .all();
  } else {
    result = db
      .select()
      .from(tasks)
      .where(eq(tasks.siteId, siteId))
      .orderBy(desc(tasks.createdAt))
      .limit(limit)
      .all();
  }
  res.json({ data: result, total: result.length });
});

// Create task (manual enqueue)
router.post("/", (req, res) => {
  const db: Db = (req as any).db;
  const id = nanoid();
  db.insert(tasks)
    .values({
      id,
      siteId: (req.params as any).siteId,
      taskType: req.body.taskType,
      payload: JSON.stringify(req.body.payload || {}),
      priority: req.body.priority || 1,
    })
    .run();
  const task = db.select().from(tasks).where(eq(tasks.id, id)).get();
  res.status(201).json({ data: task });
});

// Claim next pending task (used by heartbeat)
router.post("/claim", (req, res) => {
  const db: Db = (req as any).db;
  const siteId = (req.params as any).siteId;

  // Get highest priority pending task
  const task = db
    .select()
    .from(tasks)
    .where(and(eq(tasks.siteId, siteId), eq(tasks.status, "pending")))
    .orderBy(desc(tasks.priority))
    .limit(1)
    .get();

  if (!task) return res.json({ data: null });

  // Optimistic lock — claim it
  db.update(tasks)
    .set({ status: "claimed", claimedAt: new Date().toISOString() })
    .where(and(eq(tasks.id, task.id), eq(tasks.status, "pending")))
    .run();

  const claimed = db.select().from(tasks).where(eq(tasks.id, task.id)).get();
  res.json({ data: claimed });
});

// Complete or fail a task
router.patch("/:taskId", (req, res) => {
  const db: Db = (req as any).db;
  const { status, errorMessage } = req.body;
  const updates: Record<string, any> = {};

  if (status) updates.status = status;
  if (status === "completed") updates.completedAt = new Date().toISOString();
  if (status === "failed") {
    updates.completedAt = new Date().toISOString();
    updates.errorMessage = errorMessage || "Unknown error";
  }

  db.update(tasks).set(updates).where(eq(tasks.id, req.params.taskId)).run();
  const task = db.select().from(tasks).where(eq(tasks.id, req.params.taskId)).get();
  res.json({ data: task });
});

export { router as tasksRouter };
