import { Quiz } from "../models/Quiz.js";
import { QuizAttempt } from "../models/QuizAttempt.js";
import { QuizDailyChallenge, QuizTopicStat } from "../models/QuizLab.js";
import { recordQuestionOutcomes } from "./quizBankService.js";

/**
 * Persists what a finished quiz attempt means for the student: per-topic
 * accuracy (which powers weak-topic detection and recommendations), the daily
 * challenge result, and how hard each bank question turned out to be.
 *
 * Called from the existing marking path so every quiz — trivia rounds, generated
 * quizzes and the daily challenge — feeds the same analytics.
 */
export async function recordAttemptOutcome(attemptId: string) {
  const attempt = await QuizAttempt.findById(attemptId).lean();
  if (!attempt || attempt.status !== "submitted") return;

  const quiz = await Quiz.findById(attempt.quiz).lean();
  if (!quiz) return;

  const subject = quiz.subject;
  const topic = quiz.topic ?? "General";
  const correct = attempt.score ?? 0;
  const total = attempt.maxScore ?? 0;

  const existing = await QuizTopicStat.findOne({ user: attempt.user, subject, topic });
  const nextAttempts = (existing?.attempts ?? 0) + 1;
  const nextCorrect = (existing?.correct ?? 0) + correct;
  const nextTotal = (existing?.total ?? 0) + total;
  await QuizTopicStat.findOneAndUpdate(
    { user: attempt.user, subject, topic },
    {
      $set: {
        classLevel: quiz.classLevel ?? existing?.classLevel,
        attempts: nextAttempts,
        correct: nextCorrect,
        total: nextTotal,
        accuracy: nextTotal ? Math.round((nextCorrect / nextTotal) * 100) : 0,
        lastAttemptedAt: attempt.submittedAt ?? new Date(),
      },
    },
    { upsert: true, setDefaultsOnInsert: true },
  );

  // Question-level calibration: a question everyone gets right is too easy.
  const results = (attempt.results ?? []) as { questionIndex: number; correct: boolean | null }[];
  const pairs = results
    .filter((result) => result.correct !== null)
    .map((result) => ({ id: attempt.questionIds[result.questionIndex], correct: result.correct === true }))
    .filter((pair) => Boolean(pair.id));
  await recordQuestionOutcomes(pairs).catch(() => undefined);

  // Daily challenge bookkeeping (only when this attempt belongs to one).
  const challenge = await QuizDailyChallenge.findOne({ user: attempt.user, quiz: attempt.quiz }).lean();
  if (challenge) {
    const already = challenge.completedAt ? challenge.percentage ?? 0 : 0;
    const percentage = attempt.percentage ?? 0;
    if (!challenge.completedAt || percentage >= already) {
      await QuizDailyChallenge.updateOne(
        { _id: challenge._id },
        {
          $set: {
            attempt: attempt._id,
            score: correct,
            total,
            percentage,
            completedAt: attempt.submittedAt ?? new Date(),
            awardedXp: Math.max(challenge.awardedXp ?? 0, attempt.awardedXp ?? 0),
          },
        },
      );
    }
  }
}
