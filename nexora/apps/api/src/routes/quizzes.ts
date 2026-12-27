import { Router } from "express";
import { z } from "zod";
import { paginationSchema, questionSchema, quizAnswerSchema, quizCreateSchema } from "@nexora/shared";
import { validateBody, validateQuery } from "../middleware/validate.js";
import { requireAuth, requirePermission } from "../middleware/auth.js";
import { send, sendPaginated } from "../utils/response.js";
import { Question } from "../models/Question.js";
import { Quiz } from "../models/Quiz.js";
import { QuizAttempt } from "../models/QuizAttempt.js";
import * as quizService from "../services/quizService.js";
import { toSafeQuestion } from "../services/quizService.js";
import { ensureStarterTrivia } from "../services/starterTrivia.js";

export const quizzesRouter = Router();

quizzesRouter.get("/", validateQuery(paginationSchema), async (req, res, next) => {
  try {
    const { page, limit } = req.query as unknown as { page: number; limit: number };
    // Student-generated quizzes are private: only public trivia rounds are listed.
    const listQuery = { status: "published", visibility: { $ne: "session" } } as const;
    if ((await Quiz.countDocuments(listQuery)) === 0) await ensureStarterTrivia().catch(() => undefined);
    const [items, total] = await Promise.all([
      Quiz.find(listQuery).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).select("-questionIds").lean(),
      Quiz.countDocuments(listQuery),
    ]);
    return sendPaginated(res, items.map((q) => ({ ...q, id: String(q._id) })), { page, limit, total });
  } catch (e) { next(e); }
});
quizzesRouter.get("/:id", async (req, res, next) => {
  try {
    const quiz = await quizService.getPublishedQuiz(req.params.id);
    return send(res, { ...quiz, id: String(quiz._id), questionIds: quiz.questionIds.map(String) });
  } catch (e) { next(e); }
});

// Question bank (admin / instructor)
quizzesRouter.post("/questions", requireAuth, requirePermission("quiz:create"), validateBody(questionSchema), async (req, res, next) => {
  try {
    const q = await Question.create({ ...req.body, createdBy: req.user!.id, source: "human" });
    return send(res, { ...q.toObject(), id: String(q._id) }, 201);
  } catch (e) { next(e); }
});
quizzesRouter.get("/questions/review", requireAuth, requirePermission("question:review"), async (_req, res, next) => {
  try {
    const drafts = await Question.find({ status: "draft", source: "ai" }).sort({ createdAt: -1 }).limit(50).lean();
    return send(res, drafts.map((q) => ({ ...q, id: String(q._id) })));
  } catch (e) { next(e); }
});
quizzesRouter.patch("/questions/:id/review", requireAuth, requirePermission("question:review"), validateBody(z.object({ decision: z.enum(["publish", "reject"]) })), async (req, res, next) => {
  try {
    const q = await Question.findById(req.params.id);
    if (!q) return next(Object.assign(new Error("Question not found"), { status: 404 }));
    if (req.body.decision === "publish") { q.status = "published"; q.reviewedBy = req.user!.id as never; q.reviewedAt = new Date(); await q.save(); }
    else await Question.deleteOne({ _id: req.params.id });
    return send(res, { reviewed: true, decision: req.body.decision });
  } catch (e) { next(e); }
});

// Quiz authoring
quizzesRouter.post("/", requireAuth, requirePermission("quiz:create"), validateBody(quizCreateSchema), async (req, res, next) => {
  try {
    const quiz = await Quiz.create({ ...req.body, createdBy: req.user!.id });
    return send(res, { ...quiz.toObject(), id: String(quiz._id) }, 201);
  } catch (e) { next(e); }
});
quizzesRouter.patch("/:id/publish", requireAuth, requirePermission("quiz:publish"), async (req, res, next) => {
  try {
    const quiz = await Quiz.findByIdAndUpdate(req.params.id, { $set: { status: "published" } }, { new: true }).lean();
    if (!quiz) return next(Object.assign(new Error("Quiz not found"), { status: 404 }));
    return send(res, { ...quiz, id: String(quiz._id) });
  } catch (e) { next(e); }
});

// Attempts — answers are stored but never graded by the client.
quizzesRouter.post("/:id/start", requireAuth, async (req, res, next) => {
  try {
    const { attempt, quiz, questions } = await quizService.startQuizAttempt(req.params.id, req.user!.id);
    return send(res, { attemptId: String(attempt._id), deadline: attempt.deadline, timeLimitSeconds: quiz.timeLimitSeconds, passMark: quiz.passMark, questions }, 201);
  } catch (e) { next(e); }
});
quizzesRouter.post("/attempts/:attemptId/answers", requireAuth, validateBody(quizAnswerSchema), async (req, res, next) => {
  try { const a = await quizService.saveQuizAnswers(req.params.attemptId, req.user!.id, req.body.answers); return send(res, { saved: true, attemptId: String(a._id) }); } catch (e) { next(e); }
});
quizzesRouter.post("/attempts/:attemptId/submit", requireAuth, async (req, res, next) => {
  try { const a = await quizService.submitQuizAttempt(req.params.attemptId, req.user!.id); return send(res, { id: String(a._id), score: a.score, maxScore: a.maxScore, percentage: a.percentage, passed: a.passed, status: a.status, timeSpentSeconds: a.timeSpentSeconds, awardedXp: a.awardedXp }); } catch (e) { next(e); }
});
quizzesRouter.get("/attempts/:attemptId", requireAuth, async (req, res, next) => {
  try { return send(res, await quizService.getAttemptResults(req.params.attemptId, req.user!.id)); } catch (e) { next(e); }
});
quizzesRouter.get("/my/attempts", requireAuth, async (req, res, next) => {
  try {
    const attempts = await QuizAttempt.find({ user: req.user!.id }).sort({ createdAt: -1 }).limit(30).lean();
    return send(res, attempts.map((a) => ({ ...a, id: String(a._id) })));
  } catch (e) { next(e); }
});
export { toSafeQuestion };
