import { Router } from "express";
import { z } from "zod";
import { validateBody } from "../middleware/validate.js";
import { requireAuth, requirePermission } from "../middleware/auth.js";
import { send, sendPaginated } from "../utils/response.js";
import * as lab from "../services/quizLabService.js";

/**
 * Quiz bank administration. Admins never author questions by hand: this router
 * is monitoring, quality moderation, analytics and an explicit "expand the bank
 * for this topic" action.
 */
export const adminQuizzesRouter = Router();
adminQuizzesRouter.use(requireAuth, requirePermission("admin:read"));

adminQuizzesRouter.get("/stats", async (_req, res, next) => {
  try { return send(res, await lab.getBankStats()); } catch (e) { next(e); }
});

adminQuizzesRouter.get("/analytics", async (_req, res, next) => {
  try { return send(res, await lab.getQuizAnalytics()); } catch (e) { next(e); }
});

const listQuerySchema = z.object({
  status: z.enum(["all", "published", "draft", "flagged", "rejected"]).default("all"),
  q: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

adminQuizzesRouter.get("/questions", async (req, res, next) => {
  try {
    const query = listQuerySchema.parse(req.query);
    const { items, meta } = await lab.listBankQuestions(query);
    return sendPaginated(res, items, meta);
  } catch (e) { next(e); }
});

adminQuizzesRouter.patch(
  "/questions/:id",
  requirePermission("admin:write"),
  validateBody(z.object({ action: z.enum(["approve", "flag", "reject"]) })),
  async (req, res, next) => {
    try { return send(res, await lab.moderateBankQuestion(req.params.id, req.body.action, req.user!.id)); } catch (e) { next(e); }
  },
);

adminQuizzesRouter.post(
  "/bank/expand",
  requirePermission("admin:write"),
  validateBody(z.object({
    subject: z.string().trim().min(2).max(60),
    topic: z.string().trim().min(2).max(120),
    classLevel: z.string().trim().max(40).optional(),
    difficulty: z.enum(["easy", "medium", "hard"]).optional(),
    count: z.number().int().min(3).max(30).default(10),
  })),
  async (req, res, next) => {
    try { return send(res, await lab.expandBank(req.body), 201); } catch (e) { next(e); }
  },
);
