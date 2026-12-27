import { Router } from "express";
import { quizSpecSchema } from "@nexora/shared";
import { validateBody } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { send } from "../utils/response.js";
import * as lab from "../services/quizLabService.js";

/**
 * AI quiz lab. Students build a quiz from a class/level, subject, topic,
 * difficulty, formats and count; the API reuses approved bank questions and
 * only generates what is missing. Marking still happens in `/quizzes` so there
 * is exactly one place that can score an attempt.
 */
export const quizLabRouter = Router();
quizLabRouter.use(requireAuth);

quizLabRouter.get("/catalog", async (req, res, next) => {
  try { return send(res, await lab.getQuizCatalog(req.user!.id)); } catch (e) { next(e); }
});

quizLabRouter.get("/limits", async (req, res, next) => {
  try { return send(res, await lab.getLabLimits(req.user!.id)); } catch (e) { next(e); }
});

quizLabRouter.post("/sessions", validateBody(quizSpecSchema), async (req, res, next) => {
  try { return send(res, await lab.createQuizSession(req.user!.id, req.body), 201); } catch (e) { next(e); }
});

quizLabRouter.get("/performance", async (req, res, next) => {
  try { return send(res, await lab.getPerformance(req.user!.id)); } catch (e) { next(e); }
});

quizLabRouter.get("/recommendations", async (req, res, next) => {
  try {
    const performance = await lab.getPerformance(req.user!.id);
    return send(res, { recommendations: performance.recommendations, weakTopics: performance.weakTopics });
  } catch (e) { next(e); }
});

quizLabRouter.get("/daily", async (req, res, next) => {
  try { return send(res, await lab.getDailyChallenge(req.user!.id)); } catch (e) { next(e); }
});

quizLabRouter.post("/daily/start", async (req, res, next) => {
  try { return send(res, await lab.startDailyChallenge(req.user!.id), 201); } catch (e) { next(e); }
});

quizLabRouter.get("/leaderboard", async (req, res, next) => {
  try {
    const day = typeof req.query.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(req.query.day) ? req.query.day : undefined;
    return send(res, await lab.getDailyLeaderboard(req.user!.id, day));
  } catch (e) { next(e); }
});
