import cron from "node-cron";
import { nanoid } from "nanoid";
import { eq, and } from "drizzle-orm";
import { sites, scheduledJobs, tasks, type Db } from "@sem-agency/db";
import { runHeartbeatCycle } from "./heartbeat.js";

const activeJobs = new Map<string, cron.ScheduledTask>();
let heartbeatEnabled = process.env.HEARTBEAT_ENABLED !== "false";

export function initScheduler(db: Db) {
  console.log("Initializing scheduler...");

  // Check for due jobs every minute
  cron.schedule("* * * * *", () => {
    checkScheduledJobs(db);
  });

  // Run heartbeat every 5 minutes (claims + executes pending tasks)
  if (heartbeatEnabled) {
    cron.schedule("*/5 * * * *", async () => {
      try {
        await runHeartbeatCycle(db);
      } catch (err: any) {
        console.error(`[scheduler] heartbeat error: ${err.message}`);
      }
    });
    console.log("Scheduler initialized — jobs every minute, heartbeat every 5 minutes.");
  } else {
    console.log("Scheduler initialized — jobs every minute (heartbeat disabled).");
  }
}

function checkScheduledJobs(db: Db) {
  const activeSites = db
    .select()
    .from(sites)
    .where(eq(sites.status, "active"))
    .all();

  for (const site of activeSites) {
    const jobs = db
      .select()
      .from(scheduledJobs)
      .where(and(eq(scheduledJobs.siteId, site.id), eq(scheduledJobs.enabled, true)))
      .all();

    for (const job of jobs) {
      const jobKey = `${site.id}:${job.jobId}`;

      // Register cron if not already active
      if (!activeJobs.has(jobKey) && cron.validate(job.cronExpression)) {
        const task = cron.schedule(job.cronExpression, () => {
          enqueueJob(db, site.id, job);
        });
        activeJobs.set(jobKey, task);
      }
    }
  }
}

function enqueueJob(
  db: Db,
  siteId: string,
  job: { id: string; jobId: string; taskType: string }
) {
  // Check if there's already a pending task of this type for this site
  const existing = db
    .select()
    .from(tasks)
    .where(
      and(
        eq(tasks.siteId, siteId),
        eq(tasks.taskType, job.taskType),
        eq(tasks.status, "pending")
      )
    )
    .get();

  if (existing) return; // Don't double-enqueue

  db.insert(tasks)
    .values({
      id: nanoid(),
      siteId,
      taskType: job.taskType,
      payload: JSON.stringify({ scheduledJobId: job.jobId }),
      priority: 3, // Scheduled jobs get higher priority
    })
    .run();

  // Update last run time
  db.update(scheduledJobs)
    .set({ lastRunAt: new Date().toISOString() })
    .where(eq(scheduledJobs.id, job.id))
    .run();

  console.log(`Enqueued ${job.taskType} for site ${siteId}`);
}
