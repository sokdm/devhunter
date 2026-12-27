import { markAnswers, scoreFromResults, shuffle, type QuestionType } from "@nexora/shared";
import { Question } from "../models/Question.js";
import { Quiz } from "../models/Quiz.js";
import { QuizAttempt, type IQuizAttempt } from "../models/QuizAttempt.js";
import type { HydratedDocument } from "mongoose";
import { recordEvent } from "../models/Progress.js";
import { awardXp } from "./xpService.js";
import { recordActivity } from "./streakService.js";
import { checkAchievements } from "./achievementService.js";
import { notify } from "./notificationService.js";
import { recordAttemptOutcome } from "./quizStatsService.js";
import { badRequest, forbidden, notFound } from "../utils/response.js";

interface SafeQuestion { id: string; type: QuestionType; stem: string; options: string[]; topic: string; difficulty: string; marks: number; matchRights?: string[] }

/** Strip every answer-bearing field before anything reaches the client. */
export function toSafeQuestion(q: { _id: unknown; type: string; stem: string; options: string[]; topic: string; difficulty: string; marks: number; correctAnswer?: string | string[] }, rng: () => number = Math.random): SafeQuestion {
  const options = q.type === "multiple_choice" || q.type === "true_false" ? shuffle(q.options ?? [], rng) : q.options ?? [];
  // Matching: expose only the left labels and a shuffled pool of right values — never the mapping.
  const matchRights = q.type === "matching" && Array.isArray(q.correctAnswer)
    ? shuffle(q.correctAnswer.map((pair) => pair.split("::")[1] ?? pair), rng) : undefined;
  return { id: String(q._id), type: q.type as QuestionType, stem: q.stem, options, topic: q.topic, difficulty: q.difficulty, marks: q.marks, matchRights };
}

export async function getPublishedQuiz(quizId: string, userId?: string) {
  const quiz = await Quiz.findById(quizId).lean();
  if (!quiz || quiz.status !== "published") throw notFound("Quiz not found");
  // A generated quiz is private to the student it was built for.
  if (quiz.visibility === "session" && String(quiz.createdBy) !== userId) throw notFound("Quiz not found");
  return quiz;
}

export async function startQuizAttempt(quizId: string, userId: string) {
  const quiz = await getPublishedQuiz(quizId, userId);
  const published = await Question.find({ _id: { $in: quiz.questionIds }, status: "published" }).lean();
  if (!published.length) throw badRequest("This quiz has no published questions yet");
  let selected = published;
  if (quiz.selection === "random") selected = shuffle(published).slice(0, Math.min(quiz.questionCount, published.length));
  if (selected.length === 0) throw badRequest("No questions available for this selection");
  const attempt = await QuizAttempt.create({
    user: userId, quiz: quizId, questionIds: selected.map((q) => q._id),
    status: "in_progress", startedAt: new Date(),
    deadline: quiz.timeLimitSeconds > 0 ? new Date(Date.now() + quiz.timeLimitSeconds * 1000) : undefined,
  });
  return { attempt, quiz, questions: selected.map((q) => toSafeQuestion(q)) };
}

function assertOwnAttempt(attempt: HydratedDocument<IQuizAttempt> | null, userId: string): HydratedDocument<IQuizAttempt> {
  if (!attempt) throw notFound("Attempt not found");
  if (String(attempt.user) !== userId) throw forbidden("This attempt belongs to another student");
  return attempt;
}

export async function saveQuizAnswers(attemptId: string, userId: string, answers: Record<string, unknown>) {
  const attempt = assertOwnAttempt(await QuizAttempt.findById(attemptId), userId);
  if (attempt.status !== "in_progress") throw badRequest("This attempt has already been submitted");
  if (attempt.deadline && attempt.deadline.getTime() < Date.now()) throw badRequest("Time has expired — submit to see your result");
  attempt.answers = { ...attempt.answers, ...answers };
  await attempt.save();
  return attempt;
}

export async function submitQuizAttempt(attemptId: string, userId: string) {
  const attempt = assertOwnAttempt(await QuizAttempt.findById(attemptId), userId);
  if (attempt.status !== "in_progress") return attempt; // idempotent
  if (attempt.deadline && attempt.deadline.getTime() < Date.now()) {
    attempt.status = "expired";
    attempt.submittedAt = new Date();
    attempt.timeSpentSeconds = Math.max(0, Math.round((attempt.submittedAt.getTime() - attempt.startedAt.getTime()) / 1000));
    await attempt.save();
    throw badRequest("Time has expired. This attempt was closed without accepting answers.");
  }
  const quiz = await Quiz.findById(attempt.quiz).lean();
  if (!quiz) throw notFound("Quiz not found");
  const questions = await Question.find({ _id: { $in: attempt.questionIds } }).lean();
  const ordered = attempt.questionIds.map((id) => questions.find((q) => String(q._id) === String(id))).filter(Boolean) as typeof questions;
  const explanations: Record<string, string> = {};
  ordered.forEach((q, i) => { if (q.explanation) explanations[String(i)] = q.explanation; });
  const results = markAnswers(ordered as unknown as import("@nexora/shared").StoredQuestion[], attempt.answers, explanations);
  const { earned, total, percentage, pendingManual } = scoreFromResults(results);
  attempt.results = results; attempt.score = earned; attempt.maxScore = total; attempt.percentage = percentage;
  attempt.passed = pendingManual === 0 && percentage >= (quiz.passMark ?? 50);
  attempt.status = "submitted";
  attempt.submittedAt = new Date();
  attempt.timeSpentSeconds = Math.max(0, Math.round((attempt.submittedAt.getTime() - attempt.startedAt.getTime()) / 1000));
  if (!attempt.awardedXp && percentage >= 50) {
    attempt.awardedXp = Math.max(10, Math.round(total * 2));
    const awarded = await awardXp(userId, { source: "quiz", sourceRef: `quiz:${attempt._id}`, amount: attempt.awardedXp, subject: quiz.subject });
    if (!awarded) attempt.awardedXp = 0;
  }
  void recordActivity(userId).catch(() => undefined);
  void (async () => {
    const priorFailed = await QuizAttempt.countDocuments({ user: userId, quiz: attempt.quiz, status: "submitted", percentage: { $lt: 50 }, _id: { $ne: attempt._id } });
    await checkAchievements(userId, {
      quizzesCompleted: await QuizAttempt.countDocuments({ user: userId, status: "submitted" }),
      perfectQuiz: percentage === 100,
      revisionMaster: attempt.passed && priorFailed > 0,
    });
  })().catch(() => undefined);
  await attempt.save();
  await recordEvent({ user: userId as never, type: "quiz_attempted", subject: quiz.subject, topic: quiz.topic, quiz: attempt.quiz as never, correct: earned, total, timeSpentSeconds: attempt.timeSpentSeconds, xpAwarded: attempt.awardedXp });
  // Per-topic accuracy, question calibration and the daily challenge result.
  await recordAttemptOutcome(String(attempt._id)).catch(() => undefined);
  await notify(userId, "quiz_result", `Quiz result: ${quiz.title}`, `You scored ${percentage}% (${earned}/${total}). ${attempt.passed ? "Passed." : "Below the pass mark — try revision below."}`, { quizId: String(quiz._id), attemptId: String(attempt._id) });
  return attempt;
}

export async function getAttemptResults(attemptId: string, userId: string) {
  const attempt = assertOwnAttempt(await QuizAttempt.findById(attemptId), userId);
  if (attempt.status === "in_progress" && attempt.deadline && attempt.deadline.getTime() < Date.now()) {
    attempt.status = "expired";
    attempt.submittedAt = new Date();
    attempt.timeSpentSeconds = Math.max(0, Math.round((attempt.submittedAt.getTime() - attempt.startedAt.getTime()) / 1000));
    await attempt.save();
  }
  if (attempt.status === "in_progress") throw badRequest("Attempt is still in progress");
  const questions = await Question.find({ _id: { $in: attempt.questionIds } }).lean();
  const ordered = attempt.questionIds.map((id) => questions.find((q) => String(q._id) === String(id))).filter(Boolean) as typeof questions;
  return {
    ...attempt.toObject(), id: String(attempt._id),
    questions: ordered.map((q, i) => ({ ...toSafeQuestion(q), index: i, correctAnswer: q.correctAnswer, explanation: q.explanation, result: attempt.results[i] })),
  };
}
