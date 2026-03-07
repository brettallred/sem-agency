import { Router } from "express";
import { eq, and } from "drizzle-orm";
import { nanoid } from "nanoid";
import { siteSecrets, type Db } from "@sem-agency/db";

const router: Router = Router({ mergeParams: true });

// List secrets for a site (keys only, no values)
router.get("/", (req, res) => {
  const db: Db = (req as any).db;
  const siteId = (req.params as any).siteId;
  const secrets = db
    .select({
      id: siteSecrets.id,
      key: siteSecrets.key,
      createdAt: siteSecrets.createdAt,
      updatedAt: siteSecrets.updatedAt,
    })
    .from(siteSecrets)
    .where(eq(siteSecrets.siteId, siteId))
    .all();

  // Mask values — only show that they exist
  const masked = secrets.map((s) => ({
    ...s,
    siteId,
    hasValue: true,
  }));
  res.json({ data: masked, total: masked.length });
});

// Set a secret (upsert)
router.put("/:key", (req, res) => {
  const db: Db = (req as any).db;
  const siteId = (req.params as any).siteId;
  const key = req.params.key;
  const { value } = req.body;

  if (!value) {
    return res.status(400).json({ error: "validation", message: "value is required" });
  }

  // Check if exists
  const existing = db
    .select()
    .from(siteSecrets)
    .where(and(eq(siteSecrets.siteId, siteId), eq(siteSecrets.key, key)))
    .get();

  if (existing) {
    db.update(siteSecrets)
      .set({ value, updatedAt: new Date().toISOString() })
      .where(eq(siteSecrets.id, existing.id))
      .run();
  } else {
    db.insert(siteSecrets)
      .values({
        id: nanoid(),
        siteId,
        key,
        value,
      })
      .run();
  }

  res.json({ data: { key, updated: true } });
});

// Delete a secret
router.delete("/:key", (req, res) => {
  const db: Db = (req as any).db;
  db.delete(siteSecrets)
    .where(
      and(
        eq(siteSecrets.siteId, (req.params as any).siteId),
        eq(siteSecrets.key, req.params.key)
      )
    )
    .run();
  res.json({ data: { deleted: true } });
});

// Get a secret value (used internally by heartbeat/agents)
router.get("/:key/value", (req, res) => {
  const db: Db = (req as any).db;
  const secret = db
    .select()
    .from(siteSecrets)
    .where(
      and(
        eq(siteSecrets.siteId, (req.params as any).siteId),
        eq(siteSecrets.key, req.params.key)
      )
    )
    .get();

  if (!secret) return res.status(404).json({ error: "not_found", message: "Secret not found" });
  res.json({ data: { key: secret.key, value: secret.value } });
});

export { router as secretsRouter };
