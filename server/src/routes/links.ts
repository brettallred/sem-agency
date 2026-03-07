import { Router } from "express";
import { eq, and, desc } from "drizzle-orm";
import { nanoid } from "nanoid";
import { linkProspects, outreachCampaigns, type Db } from "@sem-agency/db";

const router: Router = Router({ mergeParams: true });

// List link prospects
router.get("/prospects", (req, res) => {
  const db: Db = (req as any).db;
  const result = db
    .select()
    .from(linkProspects)
    .where(eq(linkProspects.siteId, (req.params as any).siteId))
    .orderBy(desc(linkProspects.createdAt))
    .all();
  res.json({ data: result, total: result.length });
});

// Create prospect
router.post("/prospects", (req, res) => {
  const db: Db = (req as any).db;
  const id = nanoid();
  db.insert(linkProspects)
    .values({
      id,
      siteId: (req.params as any).siteId,
      domain: req.body.domain,
      domainRating: req.body.domainRating,
      monthlyTraffic: req.body.monthlyTraffic,
      relevanceScore: req.body.relevanceScore,
      opportunityScore: req.body.opportunityScore,
      contactName: req.body.contactName,
      contactEmail: req.body.contactEmail,
      notes: req.body.notes,
    })
    .run();
  const prospect = db.select().from(linkProspects).where(eq(linkProspects.id, id)).get();
  res.status(201).json({ data: prospect });
});

// Update prospect state
router.patch("/prospects/:prospectId", (req, res) => {
  const db: Db = (req as any).db;
  const updates: Record<string, any> = {};
  const allowed = ["state", "contactName", "contactEmail", "notes", "domainRating", "relevanceScore", "opportunityScore"];
  for (const f of allowed) {
    if (req.body[f] !== undefined) updates[f] = req.body[f];
  }
  if (req.body.state === "qualified") updates.qualifiedAt = new Date().toISOString();
  if (req.body.state === "won") updates.wonAt = new Date().toISOString();

  db.update(linkProspects).set(updates).where(eq(linkProspects.id, req.params.prospectId)).run();
  const prospect = db.select().from(linkProspects).where(eq(linkProspects.id, req.params.prospectId)).get();
  res.json({ data: prospect });
});

// List outreach campaigns
router.get("/outreach", (req, res) => {
  const db: Db = (req as any).db;
  const result = db
    .select()
    .from(outreachCampaigns)
    .where(eq(outreachCampaigns.siteId, (req.params as any).siteId))
    .orderBy(desc(outreachCampaigns.createdAt))
    .all();
  res.json({ data: result, total: result.length });
});

// Create outreach campaign
router.post("/outreach", (req, res) => {
  const db: Db = (req as any).db;
  const id = nanoid();
  db.insert(outreachCampaigns)
    .values({
      id,
      siteId: (req.params as any).siteId,
      prospectId: req.body.prospectId,
      prospectDomain: req.body.prospectDomain,
      sequenceNumber: req.body.sequenceNumber || 1,
      subjectLine: req.body.subjectLine,
      emailBody: req.body.emailBody,
      toAddress: req.body.toAddress,
    })
    .run();
  const campaign = db.select().from(outreachCampaigns).where(eq(outreachCampaigns.id, id)).get();
  res.status(201).json({ data: campaign });
});

// Update outreach campaign
router.patch("/outreach/:campaignId", (req, res) => {
  const db: Db = (req as any).db;
  const updates: Record<string, any> = {};
  if (req.body.state !== undefined) updates.state = req.body.state;
  if (req.body.state === "sent") updates.sentAt = new Date().toISOString();
  if (req.body.state === "replied") updates.repliedAt = new Date().toISOString();

  db.update(outreachCampaigns).set(updates).where(eq(outreachCampaigns.id, req.params.campaignId)).run();
  const campaign = db.select().from(outreachCampaigns).where(eq(outreachCampaigns.id, req.params.campaignId)).get();
  res.json({ data: campaign });
});

export { router as linksRouter };
