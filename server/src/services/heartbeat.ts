import { eq, and, desc, sql } from "drizzle-orm";
import { nanoid } from "nanoid";
import { spawn } from "child_process";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import {
  sites,
  agents,
  agentRuns,
  tasks,
  pipelineItems,
  activityLog,
  siteSecrets,
  type Db,
} from "@sem-agency/db";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Map task types to agent types
const TASK_AGENT_MAP: Record<string, string> = {
  generate_strategy: "strategist",
  write_article: "writer",
  edit_article: "editor",
  publish_article: "web_developer",
  generate_images: "image_generator",
  run_health_check: "technical_seo",
  run_weekly_health_report: "technical_seo",
  run_full_audit: "technical_seo",
  run_ahrefs_site_audit: "technical_seo",
  run_anomaly_check: "analytics",
  run_content_checks: "analytics",
  run_weekly_performance_report: "analytics",
  run_monthly_report: "analytics",
  remediate_issue: "web_developer",
  publish_landing_page: "web_developer",
  discover_link_prospects: "link_builder",
  run_competitor_analysis: "link_builder",
  qualify_prospect: "link_builder",
  draft_outreach_email: "link_outreach",
  send_outreach_email: "link_outreach",
  follow_up_outreach: "link_outreach",
};

// Map agent types to default models
const AGENT_MODEL_MAP: Record<string, string> = {
  strategist: "opus",
  writer: "sonnet",
  editor: "opus",
  technical_seo: "sonnet",
  analytics: "sonnet",
  web_developer: "haiku",
  link_builder: "opus",
  link_outreach: "opus",
  image_generator: "sonnet",
};

// Model name to Claude model ID
const MODEL_IDS: Record<string, string> = {
  opus: "claude-opus-4-6",
  sonnet: "claude-sonnet-4-6",
  haiku: "claude-haiku-4-5-20251001",
};

export interface HeartbeatResult {
  taskId: string;
  taskType: string;
  agentType: string;
  status: "success" | "failed" | "timeout";
  output: string;
  durationSeconds: number;
}

/**
 * Execute one heartbeat cycle for a site:
 * 1. Claim the highest-priority pending task
 * 2. Build the agent prompt with site context
 * 3. Run claude -p with the prompt
 * 4. Record the result
 */
export async function executeHeartbeat(
  db: Db,
  siteId: string
): Promise<HeartbeatResult | null> {
  // 1. Claim next pending task (optimistic lock)
  const task = db
    .select()
    .from(tasks)
    .where(and(eq(tasks.siteId, siteId), eq(tasks.status, "pending")))
    .orderBy(desc(tasks.priority))
    .limit(1)
    .get();

  if (!task) return null;

  // Optimistic lock
  const result = db
    .update(tasks)
    .set({ status: "claimed", claimedAt: new Date().toISOString() })
    .where(and(eq(tasks.id, task.id), eq(tasks.status, "pending")))
    .run();

  if (result.changes === 0) return null; // Someone else claimed it

  const agentType = TASK_AGENT_MAP[task.taskType] || "strategist";

  // Get the agent record
  const agent = db
    .select()
    .from(agents)
    .where(and(eq(agents.siteId, siteId), eq(agents.type, agentType as any)))
    .get();

  if (!agent || agent.status !== "active") {
    db.update(tasks)
      .set({
        status: "failed",
        completedAt: new Date().toISOString(),
        errorMessage: `Agent ${agentType} is not active`,
      })
      .where(eq(tasks.id, task.id))
      .run();
    return null;
  }

  // Get site config
  const site = db.select().from(sites).where(eq(sites.id, siteId)).get();
  if (!site) return null;

  // 2. Build the prompt
  const prompt = buildAgentPrompt(db, site, agent, task);

  // 3. Create agent run record
  const runId = nanoid();
  db.insert(agentRuns)
    .values({
      id: runId,
      siteId,
      agentId: agent.id,
      agentType,
      taskId: task.id,
      taskType: task.taskType,
      status: "running",
    })
    .run();

  // Update agent heartbeat timestamp
  db.update(agents)
    .set({ lastHeartbeatAt: new Date().toISOString() })
    .where(eq(agents.id, agent.id))
    .run();

  // 4. Execute claude -p
  const startTime = Date.now();
  const modelId = MODEL_IDS[agent.model as string] || MODEL_IDS.sonnet;

  try {
    const output = await runClaude(prompt, modelId, 300000); // 5 min timeout
    const durationSeconds = Math.round((Date.now() - startTime) / 1000);

    // Success
    db.update(agentRuns)
      .set({
        status: "success",
        output: JSON.stringify({ text: output.substring(0, 50000) }),
        durationSeconds,
      })
      .where(eq(agentRuns.id, runId))
      .run();

    db.update(tasks)
      .set({ status: "completed", completedAt: new Date().toISOString() })
      .where(eq(tasks.id, task.id))
      .run();

    // Log activity
    db.insert(activityLog)
      .values({
        id: nanoid(),
        siteId,
        actor: agent.name,
        actorType: "agent",
        action: `completed ${task.taskType}`,
        entityType: "task",
        entityId: task.id,
        details: JSON.stringify({ runId, durationSeconds }),
      })
      .run();

    return {
      taskId: task.id,
      taskType: task.taskType,
      agentType,
      status: "success",
      output: output.substring(0, 1000),
      durationSeconds,
    };
  } catch (err: any) {
    const durationSeconds = Math.round((Date.now() - startTime) / 1000);
    const errorMessage = err.message || "Unknown error";

    db.update(agentRuns)
      .set({
        status: err.message?.includes("timeout") ? "timeout" : "failed",
        output: JSON.stringify({ error: errorMessage }),
        durationSeconds,
      })
      .where(eq(agentRuns.id, runId))
      .run();

    db.update(tasks)
      .set({
        status: "failed",
        completedAt: new Date().toISOString(),
        errorMessage,
      })
      .where(eq(tasks.id, task.id))
      .run();

    db.insert(activityLog)
      .values({
        id: nanoid(),
        siteId,
        actor: agent.name,
        actorType: "agent",
        action: `failed ${task.taskType}`,
        entityType: "task",
        entityId: task.id,
        details: JSON.stringify({ runId, error: errorMessage }),
      })
      .run();

    return {
      taskId: task.id,
      taskType: task.taskType,
      agentType,
      status: "failed",
      output: errorMessage,
      durationSeconds,
    };
  }
}

/**
 * Build the full prompt for an agent invocation, injecting site context.
 */
function buildAgentPrompt(
  db: Db,
  site: any,
  agent: any,
  task: any
): string {
  const payload = JSON.parse(task.payload || "{}");
  const promptsDir = path.resolve(__dirname, "../../prompts");
  const promptFile = path.join(promptsDir, `${agent.type}.md`);

  // Load the agent's system prompt template (custom prompt overrides base)
  let agentPrompt = "";
  const agentConfig = JSON.parse(agent.config || "{}");
  if (agentConfig.customPrompt) {
    agentPrompt = agentConfig.customPrompt;
  } else if (fs.existsSync(promptFile)) {
    agentPrompt = fs.readFileSync(promptFile, "utf-8");
  } else {
    agentPrompt = `You are the ${agent.name} agent for ${site.domain}. Complete the assigned task.`;
  }

  // Build site context block
  const siteContext = buildSiteContext(site);

  // Build task context block
  let taskContext = `## Current Task\n\n`;
  taskContext += `**Task Type:** ${task.taskType}\n`;
  taskContext += `**Task ID:** ${task.id}\n`;
  taskContext += `**Priority:** ${task.priority}\n`;

  // Add pipeline item context if applicable
  if (payload.pipelineItemId) {
    const item = db
      .select()
      .from(pipelineItems)
      .where(eq(pipelineItems.id, payload.pipelineItemId))
      .get();
    if (item) {
      taskContext += `\n### Pipeline Item\n`;
      taskContext += `**Title:** ${item.title}\n`;
      taskContext += `**Primary Keyword:** ${item.primaryKeyword}\n`;
      taskContext += `**Secondary Keywords:** ${item.secondaryKeywords}\n`;
      taskContext += `**Search Intent:** ${item.searchIntent}\n`;
      taskContext += `**Content Type:** ${item.contentType}\n`;
      taskContext += `**Topic Cluster:** ${item.topicCluster}\n`;
      taskContext += `**Current State:** ${item.currentState}\n`;
      taskContext += `**Revision Count:** ${item.revisionCount}\n`;
      if (item.briefData) taskContext += `\n**Brief Data:**\n\`\`\`json\n${item.briefData}\n\`\`\`\n`;
      if (item.draftData) taskContext += `\n**Draft Data:**\n\`\`\`json\n${item.draftData}\n\`\`\`\n`;
      if (item.reviewData) taskContext += `\n**Review Data:**\n\`\`\`json\n${item.reviewData}\n\`\`\`\n`;
    }
  }

  // Add any extra payload context
  const extraPayload = { ...payload };
  delete extraPayload.pipelineItemId;
  if (Object.keys(extraPayload).length > 0) {
    taskContext += `\n**Additional Context:**\n\`\`\`json\n${JSON.stringify(extraPayload, null, 2)}\n\`\`\`\n`;
  }

  // Build integration credentials section
  const integrationCreds = buildIntegrationCredentials(db, site.id, agent.type);

  // API instructions for the agent to report back
  const apiInstructions = buildApiInstructions(site.id, task.id);

  return `${agentPrompt}\n\n---\n\n${siteContext}\n\n${taskContext}\n\n${integrationCreds}\n\n${apiInstructions}`;
}

function buildSiteContext(site: any): string {
  let ctx = `## Site Context\n\n`;
  ctx += `**Domain:** ${site.domain}\n`;
  ctx += `**Site Name:** ${site.name}\n`;
  ctx += `**Status:** ${site.status}\n`;

  if (site.competitors) {
    const comps = JSON.parse(site.competitors);
    if (comps.length > 0) {
      ctx += `\n### Competitors\n${comps.map((c: string) => `- ${c}`).join("\n")}\n`;
    }
  }

  if (site.topicClusters) {
    const clusters = JSON.parse(site.topicClusters);
    if (clusters.length > 0) {
      ctx += `\n### Topic Clusters\n${clusters.map((c: string) => `- ${c}`).join("\n")}\n`;
    }
  }

  if (site.contentPolicy) {
    ctx += `\n### Content Policy\n\n${site.contentPolicy}\n`;
  }

  if (site.publishingInstructions) {
    ctx += `\n### Publishing Instructions\n\n${site.publishingInstructions}\n`;
  }

  return ctx;
}

// Which integrations each agent type needs
const AGENT_INTEGRATIONS: Record<string, string[]> = {
  strategist: ["SERPAPI_API_KEY", "AHREFS_MCP_KEY"],
  writer: ["SERPAPI_API_KEY"],
  editor: ["SERPAPI_API_KEY"],
  technical_seo: ["PAGESPEED_API_KEY", "AHREFS_MCP_KEY", "GSC_SITE_URL"],
  analytics: ["GA4_PROPERTY_ID", "SERPAPI_API_KEY"],
  web_developer: ["BLOG_API_SECRET", "BLOG_API_URL", "CF_ACCESS_CLIENT_ID", "CF_ACCESS_CLIENT_SECRET"],
  link_builder: ["AHREFS_MCP_KEY", "SERPAPI_API_KEY"],
  link_outreach: ["SERPAPI_API_KEY"],
  image_generator: ["GEMINI_API_KEY", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_ACCOUNT_ID", "R2_BUCKET_NAME"],
};

function buildIntegrationCredentials(db: Db, siteId: string, agentType: string): string {
  const neededKeys = AGENT_INTEGRATIONS[agentType] || [];
  if (neededKeys.length === 0) return "";

  // Also include global env-level defaults
  const secrets = db
    .select()
    .from(siteSecrets)
    .where(eq(siteSecrets.siteId, siteId))
    .all();

  const secretMap: Record<string, string> = {};
  for (const s of secrets) {
    secretMap[s.key] = s.value;
  }

  // Fall back to process.env for keys not in site secrets
  const creds: string[] = [];
  for (const key of neededKeys) {
    const value = secretMap[key] || process.env[key];
    if (value) {
      creds.push(`- **${key}:** \`${value}\``);
    }
  }

  if (creds.length === 0) return "";

  return `## Integration Credentials\n\nUse these credentials when calling external APIs:\n\n${creds.join("\n")}\n`;
}

function buildApiInstructions(siteId: string, taskId: string): string {
  const baseUrl = `http://localhost:${process.env.PORT || 3100}`;
  return `## Reporting Results

When you complete this task, report your results by calling the SEM Agency API:

**Update task status:**
\`\`\`bash
curl -X PATCH ${baseUrl}/api/sites/${siteId}/tasks/${taskId} \\
  -H 'Content-Type: application/json' \\
  -d '{"status": "completed"}'
\`\`\`

**Update pipeline item** (if applicable):
\`\`\`bash
curl -X PATCH ${baseUrl}/api/sites/${siteId}/pipeline/{itemId} \\
  -H 'Content-Type: application/json' \\
  -d '{"currentState": "next_state", "draftData": "{...}"}'
\`\`\`

**Log activity:**
\`\`\`bash
curl -X POST ${baseUrl}/api/sites/${siteId}/activity \\
  -H 'Content-Type: application/json' \\
  -d '{"actor": "agent_name", "actorType": "agent", "action": "description", "entityType": "type", "entityId": "id"}'
\`\`\`
`;
}

/**
 * Run claude CLI with a prompt and return the output.
 */
function runClaude(
  prompt: string,
  model: string,
  timeoutMs: number
): Promise<string> {
  return new Promise((resolve, reject) => {
    const proc = spawn("claude", ["-p", prompt, "--model", model, "--output-format", "text"], {
      stdio: ["pipe", "pipe", "pipe"],
      timeout: timeoutMs,
      env: { ...process.env, CLAUDECODE: undefined },
    });

    let stdout = "";
    let stderr = "";

    proc.stdout.on("data", (data) => {
      stdout += data.toString();
    });

    proc.stderr.on("data", (data) => {
      stderr += data.toString();
    });

    proc.on("close", (code) => {
      if (code === 0) {
        resolve(stdout);
      } else {
        reject(new Error(`claude exited with code ${code}: ${stderr.substring(0, 500)}`));
      }
    });

    proc.on("error", (err) => {
      reject(err);
    });
  });
}

/**
 * Run heartbeat for all active sites. Called by the scheduler.
 */
export async function runHeartbeatCycle(db: Db): Promise<void> {
  const activeSites = db
    .select()
    .from(sites)
    .where(eq(sites.status, "active"))
    .all();

  for (const site of activeSites) {
    // Check if there are pending tasks
    const pendingCount = db
      .select({ count: sql<number>`count(*)` })
      .from(tasks)
      .where(and(eq(tasks.siteId, site.id), eq(tasks.status, "pending")))
      .get();

    if (!pendingCount || pendingCount.count === 0) continue;

    console.log(`[heartbeat] ${site.domain}: ${pendingCount.count} pending tasks`);

    try {
      const result = await executeHeartbeat(db, site.id);
      if (result) {
        console.log(
          `[heartbeat] ${site.domain}: ${result.agentType} ${result.status} (${result.taskType}, ${result.durationSeconds}s)`
        );
      }
    } catch (err: any) {
      console.error(`[heartbeat] ${site.domain}: error — ${err.message}`);
    }
  }
}
