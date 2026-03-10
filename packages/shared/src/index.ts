// ---- Site (multi-tenant unit) ----

export interface Site {
  id: string;
  name: string;
  domain: string;
  status: SiteStatus;
  contentPolicy: string | null;
  publishingInstructions: string | null;
  competitors: string | null;
  topicClusters: string | null;
  targetProposedBriefs: number;
  createdAt: string;
  updatedAt: string;
}

export type SiteStatus = "active" | "paused" | "setup";

// ---- Agents ----

export type AgentType =
  | "strategist"
  | "writer"
  | "editor"
  | "technical_seo"
  | "analytics"
  | "web_developer"
  | "link_builder"
  | "link_outreach"
  | "image_generator";

export type AgentStatus = "active" | "paused" | "error";

export interface Agent {
  id: string;
  siteId: string;
  type: AgentType;
  name: string;
  status: AgentStatus;
  model: string;
  lastHeartbeatAt: string | null;
  config: Record<string, unknown>;
  createdAt: string;
}

// ---- Content Pipeline ----

export type PipelineState =
  | "proposed"
  | "approved"
  | "in_writing"
  | "in_review"
  | "revision_needed"
  | "cmo_review"
  | "ready_to_publish"
  | "published"
  | "rejected";

export interface PipelineItem {
  id: string;
  siteId: string;
  briefId: string;
  title: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
  searchIntent: string;
  buyerJourneyStage: string;
  topicCluster: string;
  contentType: ContentType;
  currentState: PipelineState;
  priorityScore: number;
  briefData: Record<string, unknown> | null;
  draftData: Record<string, unknown> | null;
  reviewData: Record<string, unknown> | null;
  revisionCount: number;
  targetPublishDate: string | null;
  publishedUrl: string | null;
  proposedAt: string | null;
  approvedAt: string | null;
  writingStartedAt: string | null;
  reviewStartedAt: string | null;
  cmoReviewAt: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ContentType =
  | "blog_post"
  | "guide"
  | "pillar_page"
  | "resource_page"
  | "landing_page";

// ---- Tasks (agent work queue) ----

export type TaskStatus = "pending" | "claimed" | "completed" | "failed";

export type TaskType =
  | "generate_strategy"
  | "write_article"
  | "edit_article"
  | "publish_article"
  | "generate_images"
  | "run_health_check"
  | "run_weekly_health_report"
  | "run_full_audit"
  | "run_ahrefs_site_audit"
  | "run_anomaly_check"
  | "run_content_checks"
  | "run_weekly_performance_report"
  | "run_monthly_report"
  | "remediate_issue"
  | "publish_landing_page"
  | "discover_link_prospects"
  | "run_competitor_analysis"
  | "qualify_prospect"
  | "draft_outreach_email"
  | "send_outreach_email"
  | "follow_up_outreach";

export interface Task {
  id: string;
  siteId: string;
  taskType: TaskType;
  payload: Record<string, unknown>;
  status: TaskStatus;
  priority: number;
  claimedAt: string | null;
  completedAt: string | null;
  errorMessage: string | null;
  createdAt: string;
}

// ---- Agent Runs ----

export interface AgentRun {
  id: string;
  siteId: string;
  agentId: string;
  agentType: AgentType;
  taskId: string | null;
  taskType: TaskType | null;
  status: "running" | "success" | "failed" | "timeout";
  output: Record<string, unknown> | null;
  durationSeconds: number | null;
  createdAt: string;
}

// ---- Technical SEO Issues ----

export type IssueSeverity = "critical" | "high" | "medium" | "low";

export interface TechnicalIssue {
  id: string;
  siteId: string;
  issue: string;
  severity: IssueSeverity;
  category: string;
  affectedUrls: string[];
  recommendation: string | null;
  status: "open" | "in_progress" | "resolved" | "ignored";
  createdAt: string;
  resolvedAt: string | null;
}

// ---- Link Building ----

export type ProspectState =
  | "discovered"
  | "qualified"
  | "outreach_drafted"
  | "cmo_approved"
  | "sent"
  | "follow_up"
  | "won"
  | "lost";

export interface LinkProspect {
  id: string;
  siteId: string;
  domain: string;
  domainRating: number | null;
  monthlyTraffic: number | null;
  relevanceScore: number | null;
  opportunityScore: number | null;
  state: ProspectState;
  contactName: string | null;
  contactEmail: string | null;
  notes: string | null;
  createdAt: string;
}

export interface OutreachCampaign {
  id: string;
  siteId: string;
  prospectId: string;
  prospectDomain: string;
  sequenceNumber: number;
  subjectLine: string;
  emailBody: string;
  toAddress: string;
  state: "drafted" | "approved" | "sent" | "replied" | "follow_up" | "won" | "lost";
  sentAt: string | null;
  repliedAt: string | null;
  followUpDueAt: string | null;
  createdAt: string;
}

// ---- Analytics ----

export interface PerformanceLog {
  id: string;
  siteId: string;
  pipelineItemId: string | null;
  articleTitle: string;
  keyword: string;
  checkType: "30d" | "60d" | "90d";
  metrics: Record<string, unknown>;
  classification: "overperformer" | "on_track" | "underperformer" | "failed";
  createdAt: string;
}

export interface Report {
  id: string;
  siteId: string;
  reportType: "weekly_health" | "weekly_performance" | "monthly" | "full_audit";
  reportDate: string;
  metrics: Record<string, unknown>;
  content: string;
  createdAt: string;
}

// ---- Activity Log ----

export interface ActivityEntry {
  id: string;
  siteId: string;
  actor: string;
  actorType: "agent" | "user" | "system";
  action: string;
  entityType: string;
  entityId: string | null;
  details: Record<string, unknown> | null;
  resolvedAt: string | null;
  createdAt: string;
}

// ---- Scheduled Jobs ----

export interface ScheduledJob {
  id: string;
  siteId: string;
  jobId: string;
  taskType: TaskType;
  cronExpression: string;
  enabled: boolean;
  lastRunAt: string | null;
  nextRunAt: string | null;
}

// ---- Site Secrets ----

export interface SiteSecret {
  id: string;
  siteId: string;
  key: string;
  value: string;
  createdAt: string;
  updatedAt: string;
}

// ---- Content Requests (agent-detected gaps) ----

export interface ContentRequest {
  id: string;
  siteId: string;
  requestedTitle: string;
  requestedContext: string | null;
  requestedByAgent: AgentType;
  status: "pending" | "in_pipeline" | "fulfilled";
  fulfilledByBriefId: string | null;
  createdAt: string;
}

// ---- Competitor Snapshots ----

export interface CompetitorSnapshot {
  id: string;
  siteId: string;
  domain: string;
  snapshotDate: string;
  domainRating: number | null;
  organicTraffic: number | null;
  organicKeywordsCount: number | null;
  referringDomainsCount: number | null;
  topKeywords: Record<string, unknown> | null;
  topReferringDomains: Record<string, unknown> | null;
}

// ---- Agent Prompt ----

export interface AgentPrompt {
  basePrompt: string;
  customPrompt: string | null;
}

// ---- Chat ----

export interface ChatConversation {
  id: string;
  siteId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatToolCall {
  name: string;
  input: Record<string, unknown>;
  result: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  siteId: string;
  role: "user" | "assistant";
  content: string;
  toolCalls: ChatToolCall[] | null;
  inputTokens: number | null;
  outputTokens: number | null;
  createdAt: string;
}

export type ChatStreamEvent =
  | { type: "text_delta"; delta: string }
  | { type: "tool_start"; toolName: string; toolInput: Record<string, unknown> }
  | { type: "tool_result"; toolName: string; result: string }
  | { type: "message_done"; messageId: string; inputTokens: number; outputTokens: number }
  | { type: "error"; message: string };

// ---- API Response Types ----

export interface ApiResponse<T> {
  data: T;
}

export interface ApiListResponse<T> {
  data: T[];
  total: number;
}

export interface ApiError {
  error: string;
  message: string;
}
