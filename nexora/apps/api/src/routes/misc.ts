import { Router } from "express";
import { generateQuizSchema, notificationPrefsSchema } from "@nexora/shared";
import { validateBody } from "../middleware/validate.js";
import { requireAuth, requirePermission } from "../middleware/auth.js";
import { send } from "../utils/response.js";
import { Notification, NotificationPrefs } from "../models/Notification.js";
import { getPrefs } from "../services/notificationService.js";
import { getAnalytics } from "../services/analyticsService.js";
import { generateDraftQuiz } from "../services/aiQuizService.js";

export const analyticsRouter = Router();
analyticsRouter.use(requireAuth);
analyticsRouter.get("/", async (req, res, next) => { try { return send(res, await getAnalytics(req.user!.id)); } catch (e) { next(e); } });

export const aiRouter = Router();
aiRouter.post("/generate-quiz", requireAuth, validateBody(generateQuizSchema), async (req, res, next) => {
  try {
    const result = await generateDraftQuiz({ userId: req.user!.id, ...req.body });
    return send(res, { quizId: String(result.quiz._id), title: result.quiz.title, questionsGenerated: result.questions.length, requiresReview: true, message: "AI-generated questions are drafts. A teacher or admin must review them before publication." }, 201);
  } catch (e) { next(e); }
});
aiRouter.get("/generate-quiz/availability", requireAuth, async (_req, res) => send(res, { configured: Boolean(process.env.OPENROUTER_API_KEY) }));

export const notificationsRouter = Router();
notificationsRouter.use(requireAuth);
notificationsRouter.get("/", async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 30, 100);
    const items = await Notification.find({ user: req.user!.id }).sort({ createdAt: -1 }).limit(limit).lean();
    return send(res, items.map((n) => ({ ...n, id: String(n._id) })));
  } catch (e) { next(e); }
});
notificationsRouter.get("/unread-count", async (req, res, next) => {
  try { return send(res, { count: await Notification.countDocuments({ user: req.user!.id, read: false }) }); } catch (e) { next(e); }
});
notificationsRouter.patch("/read-all", async (req, res, next) => {
  try { await Notification.updateMany({ user: req.user!.id, read: false }, { $set: { read: true } }); return send(res, { marked: true }); } catch (e) { next(e); }
});
notificationsRouter.patch("/:id/read", async (req, res, next) => {
  try { await Notification.updateOne({ _id: req.params.id, user: req.user!.id }, { $set: { read: true } }); return send(res, { marked: true }); } catch (e) { next(e); }
});
notificationsRouter.get("/preferences", async (req, res, next) => { try { return send(res, await getPrefs(req.user!.id)); } catch (e) { next(e); } });
notificationsRouter.patch("/preferences", validateBody(notificationPrefsSchema), async (req, res, next) => {
  try {
    const prefs = await NotificationPrefs.findOneAndUpdate({ user: req.user!.id }, { $set: req.body }, { upsert: true, new: true, setDefaultsOnInsert: true }).lean();
    return send(res, prefs);
  } catch (e) { next(e); }
});
