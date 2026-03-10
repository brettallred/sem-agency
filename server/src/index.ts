import "dotenv/config";
import express from "express";
import cors from "cors";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
import { createDb } from "@sem-agency/db";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { sitesRouter } from "./routes/sites.js";
import { agentsRouter } from "./routes/agents.js";
import { pipelineRouter } from "./routes/pipeline.js";
import { tasksRouter } from "./routes/tasks.js";
import { issuesRouter } from "./routes/issues.js";
import { linksRouter } from "./routes/links.js";
import { reportsRouter } from "./routes/reports.js";
import { activityRouter } from "./routes/activity.js";
import { heartbeatRouter } from "./routes/heartbeat.js";
import { secretsRouter } from "./routes/secrets.js";
import { chatRouter } from "./routes/chat.js";
import { initScheduler } from "./services/scheduler.js";

const PORT = parseInt(process.env.PORT || "3100", 10);
const DB_URL = process.env.DATABASE_URL || "file:./data/sem-agency.db";

// Ensure data directory exists
const dataDir = path.resolve("data");
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const db = createDb(DB_URL);

// Auto-migrate on startup
const migrationsPath = path.resolve(__dirname, "../../packages/db/drizzle");
if (fs.existsSync(migrationsPath)) {
  migrate(db, { migrationsFolder: migrationsPath });
  console.log("Database migrations applied.");
}

const app = express();

app.use(cors());
app.use(express.json({ limit: "10mb" }));

// Inject db into request
app.use((req, _res, next) => {
  (req as any).db = db;
  next();
});

// API routes
app.use("/api/sites", sitesRouter);
app.use("/api/sites/:siteId/agents", agentsRouter);
app.use("/api/sites/:siteId/pipeline", pipelineRouter);
app.use("/api/sites/:siteId/tasks", tasksRouter);
app.use("/api/sites/:siteId/issues", issuesRouter);
app.use("/api/sites/:siteId/links", linksRouter);
app.use("/api/sites/:siteId/reports", reportsRouter);
app.use("/api/sites/:siteId/activity", activityRouter);
app.use("/api/sites/:siteId/secrets", secretsRouter);
app.use("/api/sites/:siteId/chat", chatRouter);
app.use("/api/heartbeat", heartbeatRouter);

// Serve UI in production
const uiDist = path.resolve("../ui/dist");
if (fs.existsSync(uiDist)) {
  app.use(express.static(uiDist));
  app.get("{*path}", (_req, res) => {
    res.sendFile(path.join(uiDist, "index.html"));
  });
}

app.listen(PORT, () => {
  console.log(`SEM Agency running at http://localhost:${PORT}`);
  initScheduler(db);
});
