import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as sitesSchema from "./schema/sites";
import * as agentsSchema from "./schema/agents";
import * as pipelineSchema from "./schema/pipeline";
import * as tasksSchema from "./schema/tasks";
import * as seoSchema from "./schema/seo";
import * as linksSchema from "./schema/links";
import * as activitySchema from "./schema/activity";
import * as chatSchema from "./schema/chat";

export const schema = {
  ...sitesSchema,
  ...agentsSchema,
  ...pipelineSchema,
  ...tasksSchema,
  ...seoSchema,
  ...linksSchema,
  ...activitySchema,
  ...chatSchema,
};

export function createDb(url: string) {
  const sqlite = new Database(url.replace("file:", ""));
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  return drizzle(sqlite, { schema });
}

export type Db = ReturnType<typeof createDb>;

// Re-export schema tables
export {
  sites,
  siteSecrets,
} from "./schema/sites";
export { agents, agentRuns } from "./schema/agents";
export {
  pipelineItems,
  contentRequests,
} from "./schema/pipeline";
export { tasks, scheduledJobs } from "./schema/tasks";
export {
  technicalIssues,
  performanceLogs,
  reports,
  competitorSnapshots,
} from "./schema/seo";
export {
  linkProspects,
  outreachCampaigns,
} from "./schema/links";
export { activityLog } from "./schema/activity";
export { chatConversations, chatMessages } from "./schema/chat";
