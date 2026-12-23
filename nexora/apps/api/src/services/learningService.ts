import { buildAdaptiveRecommendations, isLessonLocked, type AdaptiveRecommendation } from "@nexora/shared";
import { Course } from "../models/Course.js";
import { Lesson } from "../models/Lesson.js";
import { Progress, recordEvent } from "../models/Progress.js";
import { QuizAttempt } from "../models/QuizAttempt.js";
import { User } from "../models/User.js";
import { awardXp } from "./xpService.js";
import { recordActivity } from "./streakService.js";
import { checkAchievements } from "./achievementService.js";
import { badRequest, forbidden, notFound } from "../utils/response.js";
import { localDayBounds } from "./missionService.js";

export async function getLearningPath(courseId: string, userId: string) {
  const course = await Course.findById(courseId).lean();
  if (!course) throw notFound("Course not found");
  const lessons = await Lesson.find({ course: courseId, isPublished: true }).sort({ order: 1 }).lean();
  const progress = await Progress.find({ user: userId, course: courseId }).lean();
  const byLesson = new Map(progress.map((p) => [String(p.lesson), p]));
  const completedIds = progress.filter((p) => p.status === "completed").map((p) => String(p.lesson));
  const enriched = lessons.map((l) => {
    const p = byLesson.get(String(l._id));
    const locked = !p || p.status !== "completed" ? isLessonLocked(l.prerequisites.map(String), completedIds) : false;
    // First lesson is never locked; a lesson with no prerequisites is never locked.
    const state = p?.status === "completed" ? "completed" : locked ? "locked" : p?.status === "in_progress" ? "available" : "available";
    return { ...toStudentLesson(l), id: String(l._id), courseId: String(l.course), moduleId: l.module ? String(l.module) : undefined, prerequisites: l.prerequisites.map(String), state, bookmarked: Boolean(p?.bookmarked), timeSpentSeconds: p?.timeSpentSeconds ?? 0, completedAt: p?.completedAt };
  });
  const completedCount = enriched.filter((l) => l.state === "completed").length;
  const next = enriched.find((l) => l.state === "available") ?? null;
  return { course: { ...course, id: String(course._id) }, lessons: enriched, progressPercent: lessons.length ? Math.round((completedCount / lessons.length) * 100) : 0, nextLesson: next ? { id: next.id, title: next.title } : null };
}

export async function openLesson(lessonId: string, userId: string) {
  const lesson = await Lesson.findById(lessonId).lean();
  if (!lesson || !lesson.isPublished) throw notFound("Lesson not found");
  const completed = await Progress.find({ user: userId, lesson: { $in: lesson.prerequisites } }).select("lesson status").lean();
  const completedIds = completed.filter((p) => p.status === "completed").map((p) => String(p.lesson));
  if (isLessonLocked(lesson.prerequisites.map(String), completedIds)) throw forbidden("Complete the prerequisite lessons first");
  const existing = await Progress.findOne({ user: userId, lesson: lessonId });
  if (!existing) {
    const progress = await Progress.create({ user: userId, course: lesson.course, lesson: lessonId, status: "in_progress", startedAt: new Date() });
    await recordEvent({ user: userId as never, type: "lesson_started", subject: undefined, course: lesson.course as never, lesson: lessonId as never });
    return progress;
  }
  if (existing.status === "not_started") { existing.status = "in_progress"; existing.startedAt ??= new Date(); await existing.save(); }
  return existing;
}

export async function completeLesson(lessonId: string, userId: string, timeSpentSeconds = 0) {
  const lesson = await Lesson.findById(lessonId).lean();
  if (!lesson || !lesson.isPublished) throw notFound("Lesson not found");
  const existing = await Progress.findOne({ user: userId, lesson: lessonId }).lean();
  if (!existing || (existing.status !== "in_progress" && existing.status !== "completed")) throw badRequest("Start this lesson before completing it");
  const completed = await Progress.find({ user: userId, lesson: { $in: lesson.prerequisites } }).select("lesson status").lean();
  const completedIds = completed.filter((p) => p.status === "completed").map((p) => String(p.lesson));
  if (isLessonLocked(lesson.prerequisites.map(String), completedIds)) throw forbidden("Complete the prerequisite lessons first");
  const progress = await Progress.findOneAndUpdate(
    { user: userId, lesson: lessonId, status: "in_progress" },
    { $set: { status: "completed", completedAt: new Date() }, $inc: { timeSpentSeconds: Math.max(0, timeSpentSeconds) } },
    { new: true },
  );
  if (!progress) {
    const completedProgress = await Progress.findOne({ user: userId, lesson: lessonId });
    if (!completedProgress) throw notFound("Lesson progress not found");
    return { progress: completedProgress, xpAwarded: 0 };
  }
  // XP is awarded only on the first completion (check previous completedAt via a fresh read is racy,
  // so award based on whether a prior completed record existed before this call is approximated
  // by awarding only if awardedXp was not already recorded on the progress doc).
  // XP is deduplicated by (user, lesson) in the XP ledger, so retries and
  // re-completions can never pay twice.
  const xpAwarded = await awardXp(userId, { source: "lesson", sourceRef: `lesson:${lessonId}`, amount: lesson.xpReward ?? 10, subject: (lesson as any).subject });
  if (xpAwarded) await Progress.updateOne({ _id: progress._id }, { $set: { awardedXp: true } });
  void recordActivity(userId).catch(() => undefined);
  void checkAchievements(userId, { lessonsCompleted: await Progress.countDocuments({ user: userId, status: "completed" }) }).catch(() => undefined);
  if (xpAwarded) await recordEvent({ user: userId as never, type: "lesson_completed", course: lesson.course as never, lesson: lessonId as never, timeSpentSeconds, xpAwarded });
  return { progress, xpAwarded };
}

/** Strip answer keys and explanations from lesson exercise blocks sent to students. */
export function toStudentLesson<T extends { blocks?: unknown[] }>(lesson: T) {
  return {
    ...lesson,
    blocks: (lesson.blocks ?? []).map((block) => {
      if (!block || typeof block !== "object") return block;
      const record = block as Record<string, unknown>;
      if (!record.exercise || typeof record.exercise !== "object") return block;
      const exercise = { ...(record.exercise as Record<string, unknown>) };
      delete exercise.correctAnswer;
      delete exercise.explanation;
      return { ...record, exercise };
    }),
  };
}

export async function setBookmark(lessonId: string, userId: string, bookmarked: boolean) {
  const lesson = await Lesson.findById(lessonId).lean();
  if (!lesson) throw notFound("Lesson not found");
  return Progress.findOneAndUpdate(
    { user: userId, lesson: lessonId },
    { $setOnInsert: { user: userId, course: lesson.course, lesson: lessonId, status: "not_started", timeSpentSeconds: 0 }, $set: { bookmarked } },
    { upsert: true, new: true },
  );
}

export async function getDailyExperience(userId: string) {
  const user = await User.findById(userId).select("timeZone").lean();
  const currentDate = new Date();
  const dayKeyParts = new Intl.DateTimeFormat("en-CA", { timeZone: user?.timeZone ?? "UTC", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(currentDate);
  const dayValue = (type: string) => dayKeyParts.find((part) => part.type === type)?.value ?? "00";
  const { start, end } = localDayBounds(`${dayValue("year")}-${dayValue("month")}-${dayValue("day")}`, user?.timeZone ?? "UTC");
  const [completedToday, eventsToday, bookmarked, inProgress] = await Promise.all([
    Progress.countDocuments({ user: userId, status: "completed", completedAt: { $gte: start, $lt: end } }),
    LearningEventCount(userId, start, end),
    Progress.find({ user: userId, bookmarked: true }).populate("lesson", "title").lean(),
    Progress.find({ user: userId, status: "in_progress" }).sort({ updatedAt: -1 }).limit(1).lean(),
  ]);
  const minutesToday = Math.round(eventsToday.reduce((s, e) => s + (e.timeSpentSeconds ?? 0), 0) / 60);
  const missions = [
    { id: "lesson_1", title: "Learn something new", xpReward: 15, done: eventsToday.some((event) => event.type === "lesson_completed"), claimed: false },
    { id: "quiz_1", title: "Test yourself", xpReward: 15, done: eventsToday.some((event) => event.type === "quiz_attempted"), claimed: false },
    { id: "exam_1", title: "Exam practice", xpReward: 20, done: eventsToday.some((event) => event.type === "exam_attempted"), claimed: false },
  ];
  return {
    dailyGoal: { targetLessons: 2, completedToday, minutesToday, targetMinutes: 30 },
    missions,
    bookmarks: bookmarked.map((b) => ({ id: String(b.lesson), title: (b.lesson as unknown as { title?: string })?.title ?? "Lesson" })),
    continueLearning: inProgress[0] ? { id: String(inProgress[0].lesson), title: "Continue your lesson", subject: "Your course", courseId: String(inProgress[0].course), progressPercent: 50 } : null,
  };
}
async function LearningEventCount(_userId: string, _from: Date, _to: Date) {
  const { LearningEvent } = await import("../models/Progress.js");
  return LearningEvent.find({ user: _userId, createdAt: { $gte: _from, $lt: _to } }).lean();
}

export async function getAdaptiveRecommendations(userId: string): Promise<AdaptiveRecommendation[]> {
  const { QuizAttempt } = await import("../models/QuizAttempt.js");
  const attempts = await QuizAttempt.find({ user: userId, status: { $ne: "in_progress" } }).sort({ createdAt: 1 }).limit(100).lean();
  const byTopic = new Map<string, { topic: string; subject: string; attempts: number; correct: number; total: number; last: string }>();
  for (const a of attempts) {
    const quiz = await import("../models/Quiz.js").then((m) => m.Quiz.findById(a.quiz).lean());
    if (!quiz) continue;
    const key = `${quiz.subject}::${quiz.topic ?? "General"}`;
    const cur = byTopic.get(key) ?? { topic: quiz.topic ?? "General", subject: quiz.subject, attempts: 0, correct: 0, total: 0, last: String(a.createdAt ?? new Date()) };
    cur.attempts += 1; cur.correct += a.score; cur.total += a.maxScore || 1;
    byTopic.set(key, cur);
  }
  const stats = [...byTopic.values()].map((v) => ({ topic: v.topic, subject: v.subject, attempts: v.attempts, accuracy: v.total ? Math.round((v.correct / v.total) * 100) : 0, lastAttemptedAt: v.last }));
  // Find next available lesson across enrolled courses for the "continue" fallback.
  let nextTitle: string | undefined;
  const courses = await Course.find({ isPublished: true }).limit(1).lean();
  if (courses[0]) {
    const path = await getLearningPath(String(courses[0]._id), userId).catch(() => null);
    nextTitle = path?.nextLesson?.title;
  }
  return buildAdaptiveRecommendations(stats, nextTitle);
}
export { badRequest };
