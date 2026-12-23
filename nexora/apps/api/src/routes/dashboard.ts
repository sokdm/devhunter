import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { send } from "../utils/response.js";
import { getDashboard } from "../services/dashboardService.js";

export const dashboardRouter = Router();
dashboardRouter.get("/", requireAuth, async (req, res, next) => {
  try { return send(res, await getDashboard(req.user!.id)); } catch (e) { next(e); }
});
