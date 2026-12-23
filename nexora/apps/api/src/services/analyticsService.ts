import { computeSubjectStats } from "@nexora/shared";
import { QuizAttempt } from "../models/QuizAttempt.js";
import { ExamAttempt } from "../models/Exam.js";
import { Progress } from "../models/Progress.js";
import { Question } from "../models/Question.js";
import { Quiz } from "../models/Quiz.js";
import { getAdaptiveRecommendations } from "./learningService.js";

export async function getAnalytics(userId: string) {
  const [quizAttempts, examAttempts, completed, bookmarks] = await Promise.all([
    QuizAttempt.find({ user: userId, status: { $ne: "in_progress" } }).sort({ createdAt: 1 }).lean(),
    ExamAttempt.find({ user: userId, status: { $ne: "in_progress" } }).sort({ createdAt: -1 }).lean(),
    Progress.countDocuments({ user: userId, status: "completed" }),
    Progress.countDocuments({ user: userId, bookmarked: true }),
  ]);
  const subjectAttempts: { subject: string; correct: number; total: number; timeSpentSeconds: number; at: string }[] = [];
  const topicStats: { topic: string; subject: string; attempts: number; accuracy: number; lastAttemptedAt: string }[] = [];
  const byTopic = new Map<string, { topic: string; subject: string; attempts: number; correct: number; total: number; last: string }>();
  for (const a of quizAttempts) {
    const quiz = await Quiz.findById(a.quiz).lean();
    if (!quiz) continue;
    subjectAttempts.push({ subject: quiz.subject, correct: a.score, total: a.maxScore || 1, timeSpentSeconds: a.timeSpentSeconds ?? 0, at: String(a.createdAt) });
    const key = `${quiz.subject}::${quiz.topic ?? "General"}`;
    const cur = byTopic.get(key) ?? { topic: quiz.topic ?? "General", subject: quiz.subject, attempts: 0, correct: 0, total: 0, last: String(a.createdAt) };
    cur.attempts += 1; cur.correct += a.score; cur.total += a.maxScore || 1; cur.last = String(a.createdAt);
    byTopic.set(key, cur);
  }
  const topics = [...byTopic.values()].map((v) => ({ topic: v.topic, subject: v.subject, attempts: v.attempts, accuracy: v.total ? Math.round((v.correct / v.total) * 100) : 0, lastAttemptedAt: v.last }));
  // Improvement: compare accuracy of the first half vs the second half of quiz attempts.
  let improvement: number | null = null;
  if (subjectAttempts.length >= 4) {
    const half = Math.floor(subjectAttempts.length / 2);
    const acc = (slice: typeof subjectAttempts) => {
      const t = slice.reduce((s, a) => s + a.total, 0);
      return t ? (slice.reduce((s, a) => s + a.correct, 0) / t) * 100 : 0;
    };
    improvement = Math.round(acc(subjectAttempts.slice(half)) - acc(subjectAttempts.slice(0, half)));
  }
  const recommendations = await getAdaptiveRecommendations(userId);
  return {
    completedLessons: completed, bookmarkedLessons: bookmarks,
    quizAttempts: quizAttempts.length, examAttempts: examAttempts.length,
    totalStudySeconds: quizAttempts.reduce((s, a) => s + (a.timeSpentSeconds ?? 0), 0) + examAttempts.reduce((s, a) => s + (a.timeSpentSeconds ?? 0), 0),
    subjectPerformance: computeSubjectStats(subjectAttempts),
    topics: topics.sort((a, b) => a.accuracy - b.accuracy),
    weakTopics: topics.filter((t) => t.accuracy < 60).slice(0, 5),
    strongTopics: topics.filter((t) => t.accuracy >= 80).slice(0, 5),
    improvementPercentPoints: improvement,
    examResults: examAttempts.map((a) => ({ id: String(a._id), score: a.score, maxScore: a.maxScore, percentage: a.percentage, passed: a.passed, status: a.status, at: a.createdAt })),
    recommendations,
  };
}
export { Question };
