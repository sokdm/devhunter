import { Router } from "express";
import { z } from "zod";
import { examCreateSchema, manualMarkSchema, paginationSchema } from "@nexora/shared";
import { validateBody, validateQuery } from "../middleware/validate.js";
import { requireAuth, requirePermission } from "../middleware/auth.js";
import { send, sendPaginated } from "../utils/response.js";
import { Exam, ExamAttempt } from "../models/Exam.js";
import { Question } from "../models/Question.js";
import * as examService from "../services/examService.js";
import { toSafeQuestion } from "../services/quizService.js";

export const examsRouter = Router();

examsRouter.get("/", validateQuery(paginationSchema), async (req, res, next) => {
  try {
    const { page, limit } = req.query as unknown as { page: number; limit: number };
    const [items, total] = await Promise.all([
      Exam.find({ status: { $in: ["published", "closed"] } }).sort({ opensAt: 1 }).skip((page - 1) * limit).limit(limit).lean(),
      Exam.countDocuments({ status: { $in: ["published", "closed"] } }),
    ]);
    return sendPaginated(res, items.map((e) => ({ ...e, id: String(e._id), sections: e.sections.map((s) => ({ ...s, questionIds: s.questionIds.map(String) })) })), { page, limit, total });
  } catch (e) { next(e); }
});
examsRouter.get("/:id", async (req, res, next) => {
  try {
    const exam = await examService.getPublishedExam(req.params.id);
    return send(res, { ...exam, id: String(exam._id), sections: exam.sections.map((s) => ({ ...s, questionIds: s.questionIds.map(String) })) });
  } catch (e) { next(e); }
});
examsRouter.post("/", requireAuth, requirePermission("exam:create"), validateBody(examCreateSchema), async (req, res, next) => {
  try {
    const exam = await Exam.create({ ...req.body, opensAt: new Date(req.body.opensAt), closesAt: new Date(req.body.closesAt), createdBy: req.user!.id });
    return send(res, { ...exam.toObject(), id: String(exam._id) }, 201);
  } catch (e) { next(e); }
});
examsRouter.patch("/:id/publish", requireAuth, requirePermission("exam:create"), async (req, res, next) => {
  try {
    const exam = await Exam.findByIdAndUpdate(req.params.id, { $set: { status: "published" } }, { new: true }).lean();
    if (!exam) return next(Object.assign(new Error("Examination not found"), { status: 404 }));
    return send(res, { ...exam, id: String(exam._id) });
  } catch (e) { next(e); }
});

// Student flow
examsRouter.post("/:id/register", requireAuth, async (req, res, next) => {
  try { const r = await examService.registerForExam(req.params.id, req.user!.id); return send(res, { registered: true, id: String(r._id) }); } catch (e) { next(e); }
});
examsRouter.post("/:id/start", requireAuth, async (req, res, next) => {
  try {
    const { attempt, exam } = await examService.startExamAttempt(req.params.id, req.user!.id);
    const ids = exam.sections.flatMap((s) => s.questionIds);
    const questions = await Question.find({ _id: { $in: ids }, status: "published" }).lean();
    const ordered = ids.map((id) => questions.find((q) => String(q._id) === String(id))).filter(Boolean) as typeof questions;
    return send(res, {
      attemptId: String(attempt._id), deadline: attempt.deadline, durationSeconds: exam.durationSeconds, passMark: exam.passMark,
      sections: exam.sections.map((s, si) => ({ index: si, title: s.title, instructions: s.instructions, timeLimitSeconds: s.timeLimitSeconds, questionIds: s.questionIds.map(String) })),
      questions: ordered.map((q, i) => ({ ...toSafeQuestion(q), index: i })),
    }, 201);
  } catch (e) { next(e); }
});
examsRouter.post("/attempts/:attemptId/answers", requireAuth, validateBody(z.object({ answers: z.record(z.string(), z.unknown()), currentSection: z.number().int().min(0).optional() })), async (req, res, next) => {
  try { await examService.saveExamAnswers(req.params.attemptId, req.user!.id, req.body.answers, req.body.currentSection); return send(res, { saved: true }); } catch (e) { next(e); }
});
examsRouter.post("/attempts/:attemptId/submit", requireAuth, async (req, res, next) => {
  try {
    const a = await examService.submitExamAttempt(req.params.attemptId, req.user!.id);
    return send(res, { id: String(a._id), score: a.score, maxScore: a.maxScore, percentage: a.percentage, passed: a.passed, status: a.status, manuallyMarked: a.manuallyMarked });
  } catch (e) { next(e); }
});
examsRouter.get("/attempts/:attemptId", requireAuth, async (req, res, next) => {
  try {
    const attempt = await examService.ensureNotExpired(req.params.attemptId, req.user!.id);
    return send(res, { ...attempt.toObject(), id: String(attempt._id) });
  } catch (e) { next(e); }
});
examsRouter.get("/my/history", requireAuth, async (req, res, next) => {
  try {
    const attempts = await ExamAttempt.find({ user: req.user!.id }).sort({ createdAt: -1 }).limit(30).lean();
    return send(res, attempts.map((a) => ({ ...a, id: String(a._id) })));
  } catch (e) { next(e); }
});
// Manual marking for written answers
examsRouter.patch("/attempts/:attemptId/questions/:index/mark", requireAuth, requirePermission("exam:mark"), validateBody(manualMarkSchema), async (req, res, next) => {
  try {
    const a = await examService.manuallyMarkWritten(req.params.attemptId, Number(req.params.index), req.body.marksAwarded, req.body.feedback);
    return send(res, { id: String(a._id), score: a.score, percentage: a.percentage, passed: a.passed, manuallyMarked: a.manuallyMarked });
  } catch (e) { next(e); }
});
