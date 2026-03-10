#!/usr/bin/env npx tsx
/**
 * Migrate data from Notion SEM databases to sem-agency SQLite.
 *
 * Usage:
 *   NOTION_TOKEN=ntn_xxx SITE_ID=xxx npx tsx scripts/migrate-from-notion.ts
 *
 * Environment variables:
 *   NOTION_TOKEN  - Notion integration token
 *   SITE_ID       - sem-agency site ID to import into (run the app and create the site first)
 *   API_URL       - sem-agency API URL (default: http://localhost:3100)
 *   DRY_RUN       - set to "true" to preview without inserting
 */

import { Client } from "@notionhq/client";

const NOTION_TOKEN = process.env.NOTION_TOKEN;
const SITE_ID = process.env.SITE_ID;
const API_URL = process.env.API_URL || "http://localhost:3100";
const DRY_RUN = process.env.DRY_RUN === "true";

if (!NOTION_TOKEN) {
  console.error("ERROR: NOTION_TOKEN environment variable is required");
  process.exit(1);
}
if (!SITE_ID) {
  console.error("ERROR: SITE_ID environment variable is required");
  console.error("       Get it from the sem-agency UI or API: GET /api/sites");
  process.exit(1);
}

const notion = new Client({ auth: NOTION_TOKEN });

// Notion database IDs (from the AI SEM page)
const DATABASES = {
  contentCalendar: "306031c0-8ce2-81b5-9eb9-ec77f01ee65f",
  contentRequests: "128a8658-5471-4293-83df-f391bc972884",
  technicalIssues: "306031c0-8ce2-81b7-9bf2-c6183dde4920",
  auditLog: "306031c0-8ce2-8193-ac8d-eb220a29bc90",
  performanceLog: "306031c0-8ce2-8153-be7c-ea447e015de8",
  reports: "306031c0-8ce2-81b4-b6f3-ee57863df5d3",
  linkProspects: "318031c0-8ce2-81f6-8426-ffb6e36c2758",
  outreachCampaigns: "318031c0-8ce2-81bc-842f-d72711cdc903",
  competitorAnalysis: "318031c0-8ce2-81e7-8680-dfb4d11ea0d8",
};

// ---- Helpers ----

async function api(method: string, path: string, body?: any) {
  const url = `${API_URL}${path}`;
  if (DRY_RUN) {
    console.log(`  [DRY RUN] ${method} ${path}`, body ? JSON.stringify(body).substring(0, 200) : "");
    return { data: { id: "dry-run-id" } };
  }
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API ${method} ${path} failed (${res.status}): ${text}`);
  }
  return res.json();
}

function getTitle(props: any): string {
  const titleProp = Object.values(props).find((p: any) => p.type === "title") as any;
  if (!titleProp?.title?.length) return "";
  return titleProp.title.map((t: any) => t.plain_text).join("");
}

function getText(prop: any): string {
  if (!prop || prop.type !== "rich_text") return "";
  return prop.rich_text.map((t: any) => t.plain_text).join("");
}

function getSelect(prop: any): string | null {
  if (!prop || prop.type !== "select" || !prop.select) return null;
  return prop.select.name;
}

function getMultiSelect(prop: any): string[] {
  if (!prop || prop.type !== "multi_select") return [];
  return prop.multi_select.map((s: any) => s.name);
}

function getNumber(prop: any): number | null {
  if (!prop || prop.type !== "number") return null;
  return prop.number;
}

function getDate(prop: any): string | null {
  if (!prop || prop.type !== "date" || !prop.date) return null;
  return prop.date.start;
}

function getEmail(prop: any): string | null {
  if (!prop || prop.type !== "email") return null;
  return prop.email;
}

function getUrl(prop: any): string | null {
  if (!prop || prop.type !== "url") return null;
  return prop.url;
}

async function queryAll(databaseId: string): Promise<any[]> {
  const pages: any[] = [];
  let cursor: string | undefined;
  do {
    const res: any = await notion.databases.query({
      database_id: databaseId,
      start_cursor: cursor,
      page_size: 100,
    });
    pages.push(...res.results);
    cursor = res.has_more ? res.next_cursor : undefined;
  } while (cursor);
  return pages;
}

async function getPageContent(pageId: string): Promise<string> {
  try {
    const blocks = await notion.blocks.children.list({ block_id: pageId, page_size: 100 });
    return blocks.results
      .map((b: any) => {
        if (b.type === "paragraph") return b.paragraph.rich_text.map((t: any) => t.plain_text).join("");
        if (b.type === "heading_1") return `# ${b.heading_1.rich_text.map((t: any) => t.plain_text).join("")}`;
        if (b.type === "heading_2") return `## ${b.heading_2.rich_text.map((t: any) => t.plain_text).join("")}`;
        if (b.type === "heading_3") return `### ${b.heading_3.rich_text.map((t: any) => t.plain_text).join("")}`;
        if (b.type === "bulleted_list_item") return `- ${b.bulleted_list_item.rich_text.map((t: any) => t.plain_text).join("")}`;
        if (b.type === "numbered_list_item") return `1. ${b.numbered_list_item.rich_text.map((t: any) => t.plain_text).join("")}`;
        if (b.type === "code") return `\`\`\`\n${b.code.rich_text.map((t: any) => t.plain_text).join("")}\n\`\`\``;
        if (b.type === "divider") return "---";
        return "";
      })
      .filter(Boolean)
      .join("\n\n");
  } catch {
    return "";
  }
}

// ---- Status Mapping ----

function mapPipelineStatus(notionStatus: string | null): string {
  const map: Record<string, string> = {
    "Proposed": "proposed",
    "Approved": "approved",
    "In Writing": "in_writing",
    "In Review": "in_review",
    "Revision Needed": "revision_needed",
    "CMO Review": "cmo_review",
    "Ready to Publish": "ready_to_publish",
    "Published": "published",
  };
  return map[notionStatus || ""] || "proposed";
}

function mapContentType(notionType: string | null): string {
  if (!notionType) return "blog_post";
  const lower = notionType.toLowerCase();
  if (lower.includes("pillar")) return "pillar_page";
  if (lower.includes("guide")) return "guide";
  if (lower.includes("landing")) return "landing_page";
  if (lower.includes("resource") || lower.includes("downloadable")) return "resource_page";
  if (lower.includes("comparison") || lower.includes("buyer")) return "guide";
  return "blog_post";
}

function mapSearchIntent(notionIntent: string | null): string {
  if (!notionIntent) return "informational";
  const lower = notionIntent.toLowerCase();
  if (lower.includes("transactional")) return "transactional";
  if (lower.includes("commercial")) return "commercial";
  if (lower.includes("navigational")) return "navigational";
  return "informational";
}

function mapBuyerJourney(notionStage: string | null): string {
  if (!notionStage) return "awareness";
  const lower = notionStage.toLowerCase();
  if (lower.includes("curiosity")) return "awareness";
  if (lower.includes("research")) return "consideration";
  if (lower.includes("preparation")) return "consideration";
  if (lower.includes("selection")) return "decision";
  if (lower.includes("post")) return "retention";
  return "awareness";
}

function mapIssueSeverity(notionSeverity: string | null): string {
  const map: Record<string, string> = {
    "Critical": "critical",
    "High": "high",
    "Medium": "medium",
    "Low": "low",
  };
  return map[notionSeverity || ""] || "medium";
}

function mapIssueStatus(notionStatus: string | null): string {
  const map: Record<string, string> = {
    "Open": "open",
    "In Progress": "in_progress",
    "Resolved": "resolved",
    "Won't Fix": "ignored",
    "Fix Deployed": "resolved",
  };
  return map[notionStatus || ""] || "open";
}

function mapIssueCategory(notionCategory: string | null): string {
  const map: Record<string, string> = {
    "Crawlability": "crawlability",
    "Indexation": "indexation",
    "Core Web Vitals": "core_web_vitals",
    "On-Page": "on_page",
    "Internal Links": "internal_links",
    "Security": "security",
  };
  return map[notionCategory || ""] || "other";
}

function mapReportType(notionType: string | null): string {
  if (!notionType) return "weekly_health";
  const lower = notionType.toLowerCase();
  if (lower.includes("monthly")) return "monthly";
  if (lower.includes("full audit")) return "full_audit";
  if (lower.includes("performance")) return "weekly_performance";
  if (lower.includes("content check") || lower === "content_check") return "weekly_performance";
  if (lower.includes("alert")) return "weekly_health";
  return "weekly_health";
}

function mapProspectState(notionStatus: string | null): string {
  const map: Record<string, string> = {
    "Discovered": "discovered",
    "Qualified": "qualified",
    "Outreach Drafted": "outreach_drafted",
    "CMO Approved": "cmo_approved",
    "Sent": "sent",
    "Follow Up": "follow_up",
    "Won": "won",
    "Lost": "lost",
    "Rejected": "lost",
  };
  return map[notionStatus || ""] || "discovered";
}

function mapOutreachState(notionStatus: string | null): string {
  const map: Record<string, string> = {
    "Outreach Drafted": "drafted",
    "CMO Approved": "approved",
    "Sent": "sent",
    "Won": "won",
    "Lost": "lost",
    "Bounced": "lost",
  };
  return map[notionStatus || ""] || "drafted";
}

// Track migrated prospect domain → ID for linking outreach campaigns
const prospectIdMap = new Map<string, string>();

// ---- Migration Functions ----

async function migrateContentCalendar() {
  console.log("\n📄 Migrating Content Calendar...");
  const pages = await queryAll(DATABASES.contentCalendar);
  console.log(`   Found ${pages.length} items`);

  let migrated = 0;
  for (const page of pages) {
    const p = page.properties;
    const title = getTitle(p);
    if (!title) continue;

    // Get page content (the brief/draft content stored in the page body)
    const content = await getPageContent(page.id);

    const item = {
      title,
      primaryKeyword: getText(p["Primary Keyword"]) || title.toLowerCase(),
      secondaryKeywords: getText(p["Secondary Keywords"])
        ? getText(p["Secondary Keywords"]).split(",").map((s: string) => s.trim())
        : [],
      searchIntent: mapSearchIntent(getSelect(p["Search Intent"])),
      buyerJourneyStage: mapBuyerJourney(getSelect(p["Buyer Journey Stage"])),
      topicCluster: getSelect(p["Topic Cluster"]) || "",
      contentType: mapContentType(getSelect(p["Content Type"])),
      currentState: mapPipelineStatus(getSelect(p["Status"])),
      priorityScore: getNumber(p["Priority Score"]) || 0,
      targetPublishDate: getDate(p["Target Publish Date"]),
      briefData: getText(p["Brief"])
        ? { brief: getText(p["Brief"]), ctaType: getSelect(p["CTA Type"]) }
        : null,
      draftData: content ? { content } : null,
      sensitivityFlags: getMultiSelect(p["Sensitivity Flags"]),
    };

    try {
      await api("POST", `/api/sites/${SITE_ID}/pipeline`, item);
      migrated++;
    } catch (err: any) {
      console.error(`   ⚠ Failed to migrate "${title}": ${err.message}`);
    }
  }
  console.log(`   ✓ Migrated ${migrated}/${pages.length} pipeline items`);
}

async function migrateContentRequests() {
  console.log("\n📋 Migrating Content Requests...");
  const pages = await queryAll(DATABASES.contentRequests);
  console.log(`   Found ${pages.length} requests`);

  let migrated = 0;
  for (const page of pages) {
    const p = page.properties;
    const title = getTitle(p);
    if (!title) continue;

    const agentMap: Record<string, string> = {
      "Writer": "writer",
      "Editor": "editor",
      "Technical_Seo": "technical_seo",
    };

    const item = {
      requestedTitle: title,
      requestedContext: getText(p["Context"]) || null,
      requestedByAgent: agentMap[getSelect(p["Requested By Agent"]) || ""] || "writer",
      status: (getSelect(p["Status"]) || "Pending").toLowerCase().replace(" ", "_"),
      fulfilledByBriefId: getText(p["Fulfilled By Brief"]) || null,
    };

    try {
      await api("POST", `/api/sites/${SITE_ID}/pipeline/content-requests`, item);
      migrated++;
    } catch (err: any) {
      // If no dedicated endpoint, insert directly
      console.error(`   ⚠ Failed to migrate "${title}": ${err.message}`);
    }
  }
  console.log(`   ✓ Migrated ${migrated}/${pages.length} content requests`);
}

async function migrateTechnicalIssues() {
  console.log("\n🔧 Migrating Technical Issues...");
  const pages = await queryAll(DATABASES.technicalIssues);
  console.log(`   Found ${pages.length} issues`);

  let migrated = 0;
  for (const page of pages) {
    const p = page.properties;
    const title = getTitle(p);
    if (!title) continue;

    const item = {
      issue: title,
      description: getText(p["Description"]),
      severity: mapIssueSeverity(getSelect(p["Severity"])),
      category: mapIssueCategory(getSelect(p["Category"])),
      affectedUrls: getText(p["Affected URL(s)"])
        ? getText(p["Affected URL(s)"]).split("\n").filter(Boolean)
        : [],
      recommendation: getText(p["Recommendation"]) || null,
      status: mapIssueStatus(getSelect(p["Status"])),
      createdAt: getDate(p["First Detected"]) || page.created_time,
      resolvedAt: getDate(p["Resolved Date"]) || null,
    };

    try {
      await api("POST", `/api/sites/${SITE_ID}/issues`, item);
      migrated++;
    } catch (err: any) {
      console.error(`   ⚠ Failed to migrate "${title}": ${err.message}`);
    }
  }
  console.log(`   ✓ Migrated ${migrated}/${pages.length} technical issues`);
}

async function migrateReports() {
  console.log("\n📊 Migrating Reports...");
  const pages = await queryAll(DATABASES.reports);
  console.log(`   Found ${pages.length} reports`);

  let migrated = 0;
  for (const page of pages) {
    const p = page.properties;
    const title = getTitle(p);
    if (!title) continue;

    // Get full report content from page body
    const content = await getPageContent(page.id);

    const item = {
      reportType: mapReportType(getSelect(p["Report Type"])),
      reportDate: getDate(p["Period Start"]) || page.created_time.split("T")[0],
      metrics: {
        organicSessions: getNumber(p["Organic Sessions"]),
        bookingInquiries: getNumber(p["Booking Inquiries"]),
        keyHighlights: getText(p["Key Highlights"]),
        actionItems: getText(p["Action Items"]),
        periodStart: getDate(p["Period Start"]),
        periodEnd: getDate(p["Period End"]),
      },
      content: content || getText(p["Full Report"]) || title,
    };

    try {
      await api("POST", `/api/sites/${SITE_ID}/reports`, item);
      migrated++;
    } catch (err: any) {
      console.error(`   ⚠ Failed to migrate "${title}": ${err.message}`);
    }
  }
  console.log(`   ✓ Migrated ${migrated}/${pages.length} reports`);
}

async function migrateAuditLog() {
  console.log("\n📝 Migrating Audit Log (as reports)...");
  const pages = await queryAll(DATABASES.auditLog);
  console.log(`   Found ${pages.length} audit entries`);

  let migrated = 0;
  for (const page of pages) {
    const p = page.properties;
    const title = getTitle(p);
    if (!title) continue;

    // Get full content from page body
    const content = await getPageContent(page.id);

    const item = {
      reportType: mapReportType(getSelect(p["Report Type"])),
      reportDate: getDate(p["Date"]) || page.created_time.split("T")[0],
      metrics: {
        healthScore: getNumber(p["Health Score"]),
        criticalIssues: getNumber(p["Critical Issues"]),
        highIssues: getNumber(p["High Issues"]),
      },
      content: content || getText(p["Report"]) || title,
    };

    try {
      await api("POST", `/api/sites/${SITE_ID}/reports`, item);
      migrated++;
    } catch (err: any) {
      console.error(`   ⚠ Failed to migrate "${title}": ${err.message}`);
    }
  }
  console.log(`   ✓ Migrated ${migrated}/${pages.length} audit entries`);
}

async function migratePerformanceLog() {
  console.log("\n📈 Migrating Performance Log...");
  const pages = await queryAll(DATABASES.performanceLog);
  console.log(`   Found ${pages.length} performance entries`);

  let migrated = 0;
  for (const page of pages) {
    const p = page.properties;
    const briefId = getTitle(p);
    if (!briefId) continue;

    const classification = getSelect(p["Classification"]);

    const item = {
      articleTitle: briefId,
      keyword: briefId,
      checkType: "30d" as const, // Default — will refine based on dates
      metrics: {
        monthlyOrganicSessions: getNumber(p["Monthly Organic Sessions"]),
        primaryKeywordPosition: getNumber(p["Primary Keyword Position"]),
        retreatPageReferrals: getNumber(p["Retreat Page Referrals"]),
        bookingInquiries: getNumber(p["Booking Inquiries"]),
        url: getUrl(p["URL"]),
        publishedDate: getDate(p["Published Date"]),
        check30d: getDate(p["30-Day Check"]),
        check60d: getDate(p["60-Day Check"]),
        check90d: getDate(p["90-Day Check"]),
        notes: getText(p["Notes"]),
      },
      classification: (classification || "on_track").toLowerCase().replace(" ", "_"),
    };

    try {
      await api("POST", `/api/sites/${SITE_ID}/reports/performance`, item);
      migrated++;
    } catch (err: any) {
      console.error(`   ⚠ Failed to migrate "${briefId}": ${err.message}`);
    }
  }
  console.log(`   ✓ Migrated ${migrated}/${pages.length} performance entries`);
}

async function migrateLinkProspects() {
  console.log("\n🔗 Migrating Link Prospects...");
  const pages = await queryAll(DATABASES.linkProspects);
  console.log(`   Found ${pages.length} prospects`);

  let migrated = 0;
  for (const page of pages) {
    const p = page.properties;
    const domain = getTitle(p);
    if (!domain) continue;

    const item = {
      domain,
      domainRating: getNumber(p["Domain Rating"]),
      monthlyTraffic: getNumber(p["Monthly Traffic"]),
      relevanceScore: getNumber(p["Relevance Score"]),
      opportunityScore: getNumber(p["Opportunity Score"]),
      state: mapProspectState(getSelect(p["Status"])),
      contactName: getText(p["Contact Name"]) || null,
      contactEmail: getEmail(p["Contact Email"]) || null,
      notes: getText(p["Notes"])
        ? `Source: ${getSelect(p["Source"]) || "unknown"}. Competitor: ${getSelect(p["Competitor Source"]) || "N/A"}. ${getText(p["Notes"])}`
        : `Source: ${getSelect(p["Source"]) || "unknown"}. Competitor: ${getSelect(p["Competitor Source"]) || "N/A"}.`,
      createdAt: getDate(p["Discovered At"]) || page.created_time,
      wonAt: getDate(p["Won At"]) || null,
    };

    try {
      const res = await api("POST", `/api/sites/${SITE_ID}/links/prospects`, item);
      if (res?.data?.id) {
        prospectIdMap.set(domain.toLowerCase(), res.data.id);
      }
      migrated++;
    } catch (err: any) {
      console.error(`   ⚠ Failed to migrate "${domain}": ${err.message}`);
    }
  }
  console.log(`   ✓ Migrated ${migrated}/${pages.length} link prospects`);
}

async function migrateOutreachCampaigns() {
  console.log("\n📩 Migrating Outreach Campaigns...");
  const pages = await queryAll(DATABASES.outreachCampaigns);
  console.log(`   Found ${pages.length} campaigns`);

  let migrated = 0;
  for (const page of pages) {
    const p = page.properties;
    const domain = getTitle(p);
    if (!domain) continue;

    // Look up the prospect ID from previously migrated prospects
    const prospectId = prospectIdMap.get(domain.toLowerCase());
    if (!prospectId) {
      console.error(`   ⚠ Skipping outreach for "${domain}" — no matching prospect found`);
      continue;
    }

    const item = {
      prospectId,
      prospectDomain: domain,
      sequenceNumber: getNumber(p["Sequence Number"]) || 1,
      subjectLine: getText(p["Subject Line"]) || `Outreach to ${domain}`,
      emailBody: getText(p["Email Body"]) || "",
      toAddress: getEmail(p["Contact Email"]) || "",
      state: mapOutreachState(getSelect(p["Status"])),
      sentAt: getDate(p["Sent At"]) || null,
      followUpDueAt: getDate(p["Follow Up Due"]) || null,
    };

    try {
      await api("POST", `/api/sites/${SITE_ID}/links/outreach`, item);
      migrated++;
    } catch (err: any) {
      console.error(`   ⚠ Failed to migrate "${domain}": ${err.message}`);
    }
  }
  console.log(`   ✓ Migrated ${migrated}/${pages.length} outreach campaigns`);
}

async function migrateCompetitorAnalysis() {
  console.log("\n⚔️  Migrating Competitor Analysis...");
  const pages = await queryAll(DATABASES.competitorAnalysis);
  console.log(`   Found ${pages.length} snapshots`);

  let migrated = 0;
  for (const page of pages) {
    const p = page.properties;
    const title = getTitle(p);
    if (!title) continue;

    // Get full report content from page body
    const content = await getPageContent(page.id);

    // This maps to competitor_snapshots table — create as a report since competitor
    // snapshots in sem-agency are per-competitor. We'll store as a report with metadata.
    const item = {
      reportType: "monthly",
      reportDate: getDate(p["Report Date"]) || page.created_time.split("T")[0],
      metrics: {
        eccDomainRating: getNumber(p["ECC Domain Rating"]),
        eccReferringDomains: getNumber(p["ECC Referring Domains"]),
        rythmiaDomainRating: getNumber(p["Rythmia Domain Rating"]),
        rythmiaReferringDomains: getNumber(p["Rythmia Referring Domains"]),
        oneHeartDomainRating: getNumber(p["One Heart Domain Rating"]),
        oneHeartReferringDomains: getNumber(p["One Heart Referring Domains"]),
        keywordGapsFound: getNumber(p["Keyword Gaps Found"]),
        highPriorityProspectsFound: getNumber(p["High Priority Prospects Found"]),
      },
      content: content || getText(p["Full Report"]) || title,
    };

    try {
      await api("POST", `/api/sites/${SITE_ID}/reports`, item);
      migrated++;
    } catch (err: any) {
      console.error(`   ⚠ Failed to migrate "${title}": ${err.message}`);
    }
  }
  console.log(`   ✓ Migrated ${migrated}/${pages.length} competitor snapshots`);
}

// ---- Main ----

async function main() {
  console.log("═══════════════════════════════════════════════");
  console.log("  SEM Agency — Notion → SQLite Migration");
  console.log("═══════════════════════════════════════════════");
  console.log(`  API URL:  ${API_URL}`);
  console.log(`  Site ID:  ${SITE_ID}`);
  console.log(`  Dry Run:  ${DRY_RUN}`);
  console.log("═══════════════════════════════════════════════");

  // Verify the site exists
  try {
    const res = await api("GET", `/api/sites/${SITE_ID}`, undefined);
    if (!DRY_RUN) {
      console.log(`  Site:     ${(res as any).data?.name} (${(res as any).data?.domain})`);
    }
  } catch {
    console.error(`ERROR: Site ${SITE_ID} not found. Start the sem-agency server first.`);
    process.exit(1);
  }

  // Run migrations in order (not parallel — Notion API rate limits)
  await migrateContentCalendar();
  await migrateContentRequests();
  await migrateTechnicalIssues();
  await migrateReports();
  await migrateAuditLog();
  await migratePerformanceLog();
  await migrateLinkProspects();
  await migrateOutreachCampaigns();
  await migrateCompetitorAnalysis();

  console.log("\n═══════════════════════════════════════════════");
  console.log("  Migration complete!");
  if (DRY_RUN) {
    console.log("  (Dry run — no data was inserted. Remove DRY_RUN=true to execute.)");
  }
  console.log("═══════════════════════════════════════════════\n");
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
