import { Router } from "express";
import { isDatabaseConnected } from "../config/database.js";

export const healthRouter = Router();
healthRouter.get("/", (_req, res) => {
  const db = isDatabaseConnected();
  res.status(db ? 200 : 503).json({ success: true, data: { status: db ? "ok" : "degraded", service: "nexora-api", version: "1.0.0", database: db ? "ok" : "unavailable", uptimeSeconds: Math.round(process.uptime()) } });
});
healthRouter.get("/ready", (_req, res) => {
  if (!isDatabaseConnected()) return res.status(503).json({ success: false, error: { code: "UNAVAILABLE", message: "Database not ready" } });
  return res.json({ success: true, data: { ready: true } });
});
