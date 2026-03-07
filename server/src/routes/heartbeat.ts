import { Router } from "express";
import { executeHeartbeat, runHeartbeatCycle } from "../services/heartbeat.js";
import type { Db } from "@sem-agency/db";

const router: Router = Router();

// Trigger heartbeat for all active sites
router.post("/run", async (req, res) => {
  const db: Db = (req as any).db;
  try {
    await runHeartbeatCycle(db);
    res.json({ data: { status: "completed" } });
  } catch (err: any) {
    res.status(500).json({ error: "heartbeat_failed", message: err.message });
  }
});

// Trigger heartbeat for a specific site
router.post("/run/:siteId", async (req, res) => {
  const db: Db = (req as any).db;
  try {
    const result = await executeHeartbeat(db, (req.params as any).siteId);
    res.json({ data: result });
  } catch (err: any) {
    res.status(500).json({ error: "heartbeat_failed", message: err.message });
  }
});

export { router as heartbeatRouter };
