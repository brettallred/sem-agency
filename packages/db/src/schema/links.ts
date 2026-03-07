import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";
import { sites } from "./sites";

export const linkProspects = sqliteTable("link_prospects", {
  id: text("id").primaryKey(),
  siteId: text("site_id")
    .notNull()
    .references(() => sites.id, { onDelete: "cascade" }),
  domain: text("domain").notNull(),
  domainRating: real("domain_rating"),
  monthlyTraffic: integer("monthly_traffic"),
  relevanceScore: real("relevance_score"),
  opportunityScore: real("opportunity_score"),
  state: text("state", {
    enum: [
      "discovered",
      "qualified",
      "outreach_drafted",
      "cmo_approved",
      "sent",
      "follow_up",
      "won",
      "lost",
    ],
  })
    .notNull()
    .default("discovered"),
  contactName: text("contact_name"),
  contactEmail: text("contact_email"),
  notes: text("notes"),
  createdAt: text("created_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
  qualifiedAt: text("qualified_at"),
  wonAt: text("won_at"),
});

export const outreachCampaigns = sqliteTable("outreach_campaigns", {
  id: text("id").primaryKey(),
  siteId: text("site_id")
    .notNull()
    .references(() => sites.id, { onDelete: "cascade" }),
  prospectId: text("prospect_id")
    .notNull()
    .references(() => linkProspects.id, { onDelete: "cascade" }),
  prospectDomain: text("prospect_domain").notNull(),
  sequenceNumber: integer("sequence_number").notNull().default(1),
  subjectLine: text("subject_line").notNull(),
  emailBody: text("email_body").notNull(),
  toAddress: text("to_address").notNull(),
  state: text("state", {
    enum: ["drafted", "approved", "sent", "replied", "follow_up", "won", "lost"],
  })
    .notNull()
    .default("drafted"),
  sentAt: text("sent_at"),
  repliedAt: text("replied_at"),
  followUpDueAt: text("follow_up_due_at"),
  createdAt: text("created_at")
    .notNull()
    .$defaultFn(() => new Date().toISOString()),
});
