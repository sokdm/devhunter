import { markAnswers, scoreFromResults } from "@nexora/shared";
import { Exam, ExamAttempt, ExamRegistration } from "../models/Exam.js";
import { Question } from "../models/Question.js";
import { recordEvent } from "../models/Progress.js";
import { awardXp } from "./xpService.js";
import { recordActivity } from "./streakService.js";
import { notify } from "./notificationService.js";
import { badRequest, forbidden, notFound } from "../utils/response.js";

export async function getPublishedExam(examId: string) {
  const exam = await Exam.findById(examId).lean();
  if (!exam || exam.status === "draft") throw notFound("Examination not found");
  return exam;
}

export async function registerForExam(examId: string, userId: string) {
  const exam = await getPublishedExam(examId);
  const now = new Date();
  if (!exam.requiresRegistration) throw badRequest("This examination does not require registration");
  if (now < exam.opensAt || now > exam.closesAt) throw badRequest("Registration is not open for this examination");
  const existing = await ExamRegistration.findOne({ user: userId, exam: examId });
  if (existing) return existing;
  return ExamRegistration.create({ user: userId, exam: examId });
}

export async function startExamAttempt(examId: string, userId: string) {
  const exam = await getPublishedExam(examId);
  const now = new Date();
  if (now < exam.opensAt || now > exam.closesAt) throw badRequest("This examination is not currently open");
  if (exam.requiresRegistration) {
    const reg = await ExamRegistration.findOne({ user: userId, exam: examId }).lean();
    if (!reg) throw badRequest("Register for this examination before starting");
  }
  const existing = await ExamAttempt.findOne({ user: userId, exam: examId, status: "in_progress" });
  if (existing) return { attempt: existing, exam };
  const attempt = await ExamAttempt.create({
    user: userId, exam: examId, status: "in_progress", startedAt: now,
    deadline: new Date(Math.min(now.getTime() + exam.durationSeconds * 1000, exam.closesAt.getTime())),
  });
  return { attempt, exam };
}

async function loadQuestions(exam: { sections: { questionIds: unknown[] }[] }) {
  const ids = exam.sections.flatMap((s) => s.questionIds);
  const questions = await Question.find({ _id: { $in: ids }, status: "published" }).lean();
  return ids.map((id) => questions.find((q) => String(q._id) === String(id))).filter(Boolean) as typeof questions;
}

export async function saveExamAnswers(attemptId: string, userId: string, answers: Record<string, unknown>, currentSection?: number) {
  const attempt = await ExamAttempt.findById(attemptId);
  if (!attempt) throw notFound("Attempt not found");
  if (String(attempt.user) !== userId) throw forbidden();
  if (attempt.status !== "in_progress") throw badRequest("This attempt has already been submitted");
  if (attempt.deadline && attempt.deadline.getTime() < Date.now()) throw badRequest("Time has expired — the attempt will be submitted automatically");
  attempt.answers = { ...attempt.answers, ...answers };
  if (typeof currentSection === "number") {
    const exam = await Exam.findById(attempt.exam).select("sections").lean();
    if (!exam || currentSection >= exam.sections.length) throw badRequest("Invalid examination section");
    attempt.currentSection = currentSection;
  }
  await attempt.save();
  return attempt;
}

export async function submitExamAttempt(attemptId: string, userId: string) {
  const attempt = await ExamAttempt.findById(attemptId);
  if (!attempt) throw notFound("Attempt not found");
  if (String(attempt.user) !== userId) throw forbidden();
  if (attempt.status !== "in_progress") return attempt;
  const exam = await Exam.findById(attempt.exam).lean();
  if (!exam) throw notFound("Examination not found");
  const questions = await loadQuestions(exam);
  const results = markAnswers(questions as unknown as import("@nexora/shared").StoredQuestion[], attempt.answers);
  const { earned, total, percentage, pendingManual } = scoreFromResults(results);
  const expired = Boolean(attempt.deadline && attempt.deadline.getTime() < Date.now());
  attempt.results = results; attempt.score = earned; attempt.maxScore = total; attempt.percentage = percentage;
  attempt.status = expired ? "expired" : "submitted"; attempt.submittedAt = new Date();
  attempt.timeSpentSeconds = Math.max(0, Math.round((attempt.submittedAt.getTime() - attempt.startedAt.getTime()) / 1000));
  attempt.passed = pendingManual === 0 && percentage >= (exam.passMark ?? 50);
  attempt.manuallyMarked = pendingManual > 0;
  if (!attempt.awardedXp && attempt.passed) {
    const awarded = await awardXp(userId, { source: "exam", sourceRef: `exam:${attempt._id}`, amount: 50, subject: exam.subject });
    attempt.awardedXp = awarded;
  }
  void recordActivity(userId).catch(() => undefined);
  await attempt.save();
  await recordEvent({ user: userId as never, type: "exam_attempted", subject: exam.subject, exam: attempt.exam as never, correct: earned, total, timeSpentSeconds: attempt.timeSpentSeconds, xpAwarded: attempt.awardedXp });
  await notify(userId, "exam_result", `Examination result: ${exam.title}`, pendingManual ? `Your result is pending manual marking for ${pendingManual} written answer(s).` : `You scored ${percentage}% (${earned}/${total}).`, { examId: String(exam._id), attemptId: String(attempt._id) });
  return attempt;
}

/** Auto-submit when an attempt is viewed after its deadline (checked server-side). */
export async function ensureNotExpired(attemptId: string, userId: string) {
  const attempt = await ExamAttempt.findById(attemptId);
  if (!attempt || String(attempt.user) !== userId) throw notFound("Attempt not found");
  if (attempt.status === "in_progress" && attempt.deadline && attempt.deadline.getTime() < Date.now()) {
    return submitExamAttempt(attemptId, userId);
  }
  return attempt;
}

export async function manuallyMarkWritten(attemptId: string, questionIndex: number, marksAwarded: number, feedback?: string) {
  const attempt = await ExamAttempt.findById(attemptId);
  if (!attempt || attempt.status === "in_progress") throw badRequest("Only submitted attempts can be manually marked");
  const result = attempt.results[questionIndex];
  if (!result || result.correct !== null) throw badRequest("This question is not awaiting manual marking");
  result.marksAwarded = Math.min(Math.max(0, marksAwarded), result.maxMarks);
  result.correct = result.marksAwarded > 0;
  if (feedback !== undefined) (result as typeof result & { feedback?: string }).feedback = feedback;
  attempt.score = attempt.results.reduce((s, r) => s + r.marksAwarded, 0);
  attempt.maxScore = attempt.results.reduce((s, r) => s + r.maxMarks, 0);
  attempt.percentage = attempt.maxScore ? Math.round((attempt.score / attempt.maxScore) * 100) : 0;
  attempt.manuallyMarked = attempt.results.some((r) => r.correct === null);
  const exam = await Exam.findById(attempt.exam).select("passMark").lean();
  attempt.passed = !attempt.manuallyMarked && attempt.percentage >= (exam?.passMark ?? 50);
  await attempt.save();
  if (!attempt.manuallyMarked && attempt.passed && !attempt.awardedXp) {
    attempt.awardedXp = await awardXp(String(attempt.user), { source: "exam", sourceRef: `exam:${attempt._id}`, amount: 50, subject: exam?.subject });
    await attempt.save();
  }
  return attempt;
}
