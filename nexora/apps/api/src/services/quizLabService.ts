import {
  QUIZ_CLASS_LEVELS,
  QUIZ_FORMATS,
  buildQuizRecommendations,
  computeWeakTopics,
  dailyChallengeSpec,
  dayKey,
  normalizePlan,
  planEntitlements,
  quizGenerationLimit,
  quizMaxQuestions,
  quizSpecSchema,
  shuffleWith,
  type PlanId,
  type QuizSpec,
  type TopicPerformance,
} from "@nexora/shared";
import { Question } from "../models/Question.js";
import { Quiz } from "../models/Quiz.js";
import { QuizAttempt } from "../models/QuizAttempt.js";
import { QuizDailyChallenge, QuizGenerationLog, QuizTopicStat } from "../models/QuizLab.js";
import { TutorDailyCounter } from "../models/LearningEngine.js";
import { ensureBankQuestions, markQuestionsServed } from "./quizBankService.js";
import { getUserPlan } from "./entitlementService.js";
import { badRequest } from "../utils/response.js";

/**
 * Quiz lab orchestration: the student-facing spec (class/level, subject, topic,
 * difficulty, formats, count, timed) becomes a private `Quiz` document built
 * from bank questions, which is then played, marked and analysed by the existing
 * quiz engine. Nothing here marks answers — that stays server-side in
 * `quizService` — and no student ever sees an answer key.
 */

function usageDay(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

export interface LabSession {
  quizId: string;
  spec: QuizSpec;
  questionCount: number;
  timeLimitSeconds: number;
  reused: number;
  generated: number;
  plan: PlanId;
  remainingGenerations: number;
}

/** Meters the expensive step: one AI quiz build per request, capped per plan. */
async function consumeGenerationAllowance(userId: string, plan: PlanId) {
  const limit = quizGenerationLimit(plan);
  const day = usageDay();
  const counter = await TutorDailyCounter.findOneAndUpdate(
    { user: userId, day },
    { $inc: { quizGenerations: 1 } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  const used = counter.quizGenerations ?? 0;
  if (used > limit) {
    await TutorDailyCounter.updateOne({ _id: counter._id }, { $inc: { quizGenerations: -1 } });
    throw badRequest(`${planEntitlements(plan).name} includes ${limit} AI quiz builds per day. Upgrade for more, or replay a saved quiz.`);
  }
  return Math.max(0, limit - used);
}

async function generationsUsedToday(userId: string) {
  const counter = await TutorDailyCounter.findOne({ user: userId, day: usageDay() }).lean();
  return counter?.quizGenerations ?? 0;
}

export async function getQuizCatalog(userId: string) {
  const plan = await getUserPlan(userId);
  const [subjects, topics, bankStats, used] = await Promise.all([
    Question.distinct("subject", { status: "published" }),
    Question.distinct("topic", { status: "published" }),
    Question.countDocuments({ status: "published", "quality.score": { $gte: 80 } }),
    generationsUsedToday(userId),
  ]);
  const limit = quizGenerationLimit(plan);
  return {
    plan,
    classLevels: QUIZ_CLASS_LEVELS,
    formats: QUIZ_FORMATS,
    subjects: (subjects as string[]).sort(),
    topics: (topics as string[]).sort(),
    bank: { approved: bankStats },
    limits: {
      generationsPerDay: limit,
      generationsUsed: used,
      generationsRemaining: Math.max(0, limit - used),
      maxQuestions: quizMaxQuestions(plan),
      timedQuizzes: true,
    },
  };
}

/**
 * Builds (or rebuilds) a private quiz for one student. Reuses bank questions
 * first; the AI only writes what is missing.
 */
export async function createQuizSession(userId: string, rawSpec: unknown, source: "student" | "daily" = "student"): Promise<LabSession> {
  const plan = await getUserPlan(userId);
  const spec = quizSpecSchema.parse(rawSpec);
  const maxQuestions = quizMaxQuestions(plan);
  if (spec.count > maxQuestions) {
    throw badRequest(`The ${planEntitlements(plan).name} plan supports up to ${maxQuestions} questions per quiz.`);
  }
  const remaining = await consumeGenerationAllowance(userId, plan);

  const bank = await ensureBankQuestions({
    subject: spec.subject,
    topic: spec.topic,
    classLevel: spec.classLevel,
    difficulty: spec.difficulty,
    formats: spec.formats,
    count: spec.count,
    userId,
    source,
  });

  const selected = shuffleWith(bank.questions).slice(0, spec.count);
  const timeLimitSeconds = spec.timed ? selected.length * spec.secondsPerQuestion : 0;
  const quiz = await Quiz.create({
    title: `${spec.subject} · ${spec.topic} · ${spec.difficulty}`,
    description: `${spec.classLevel} practice generated for you — ${selected.length} questions${spec.timed ? `, ${spec.secondsPerQuestion}s each` : ", untimed"}.`,
    subject: spec.subject,
    topic: spec.topic,
    classLevel: spec.classLevel,
    formats: spec.formats,
    secondsPerQuestion: spec.timed ? spec.secondsPerQuestion : 0,
    type: spec.timed ? "timed" : "practice",
    timeLimitSeconds,
    passMark: 50,
    selection: "random",
    questionCount: selected.length,
    difficulty: spec.difficulty,
    status: "published",
    // Private: it belongs to this student and never appears in the trivia list.
    visibility: "session",
    questionIds: selected.map((question) => question._id),
    createdBy: userId,
    generatedByAi: bank.generated > 0,
  });
  await markQuestionsServed(selected.map((question) => question._id)).catch(() => undefined);

  return {
    quizId: String(quiz._id),
    spec,
    questionCount: selected.length,
    timeLimitSeconds,
    reused: bank.reused,
    generated: bank.generated,
    plan,
    remainingGenerations: remaining,
  };
}

export interface PerformanceSummary {
  plan: PlanId;
  totals: { attempts: number; correct: number; total: number; accuracy: number; quizzes: number; timeSpentSeconds: number };
  topics: TopicPerformance[];
  weakTopics: TopicPerformance[];
  strongTopics: TopicPerformance[];
  recommendations: ReturnType<typeof buildQuizRecommendations>;
  recent: { id: string; title: string; subject: string; topic: string; percentage: number; submittedAt?: string }[];
}

export async function getPerformance(userId: string): Promise<PerformanceSummary> {
  const plan = await getUserPlan(userId);
  const [stats, attempts] = await Promise.all([
    QuizTopicStat.find({ user: userId }).sort({ accuracy: 1, attempts: -1 }).limit(200).lean(),
    QuizAttempt.find({ user: userId, status: "submitted" }).sort({ submittedAt: -1 }).limit(200).lean(),
  ]);

  const topics: TopicPerformance[] = stats.map((stat) => ({
    subject: stat.subject,
    topic: stat.topic,
    attempts: stat.attempts,
    correct: stat.correct,
    total: stat.total,
    accuracy: stat.accuracy,
    lastAttemptedAt: (stat.lastAttemptedAt ?? stat.updatedAt ?? new Date()).toISOString(),
  }));

  const totalCorrect = topics.reduce((sum, stat) => sum + stat.correct, 0);
  const totalQuestions = topics.reduce((sum, stat) => sum + stat.total, 0);
  const recentQuizzes = await Quiz.find({ _id: { $in: attempts.slice(0, 10).map((attempt) => attempt.quiz) } }).select("title subject topic").lean();
  const quizById = new Map(recentQuizzes.map((quiz) => [String(quiz._id), quiz]));

  return {
    plan,
    totals: {
      attempts: attempts.length,
      correct: totalCorrect,
      total: totalQuestions,
      accuracy: totalQuestions ? Math.round((totalCorrect / totalQuestions) * 100) : 0,
      quizzes: attempts.length,
      timeSpentSeconds: attempts.reduce((sum, attempt) => sum + (attempt.timeSpentSeconds ?? 0), 0),
    },
    topics,
    weakTopics: computeWeakTopics(topics, 5),
    strongTopics: [...topics].filter((stat) => stat.accuracy >= 80).sort((a, b) => b.accuracy - a.accuracy).slice(0, 5),
    recommendations: buildQuizRecommendations(topics),
    recent: attempts.slice(0, 10).map((attempt) => {
      const quiz = quizById.get(String(attempt.quiz));
      return {
        id: String(attempt._id),
        title: quiz?.title ?? "Quiz",
        subject: quiz?.subject ?? "",
        topic: quiz?.topic ?? "",
        percentage: attempt.percentage ?? 0,
        submittedAt: attempt.submittedAt?.toISOString(),
      };
    }),
  };
}

/* ------------------------------------------------------------ daily challenge */

export interface DailyChallengeState {
  spec: ReturnType<typeof dailyChallengeSpec>;
  completed: boolean;
  percentage?: number;
  awardedXp?: number;
  quizId?: string;
  attemptId?: string;
}

export async function getDailyChallenge(userId: string): Promise<DailyChallengeState> {
  const day = dayKey();
  const spec = dailyChallengeSpec(day);
  const record = await QuizDailyChallenge.findOne({ user: userId, dayKey: day }).lean();
  return {
    spec,
    completed: Boolean(record?.completedAt),
    percentage: record?.percentage,
    awardedXp: record?.awardedXp,
    quizId: record ? String(record.quiz) : undefined,
    attemptId: record?.attempt ? String(record.attempt) : undefined,
  };
}

/**
 * Starts today's challenge. One per student per UTC day: a repeat request returns
 * the same quiz so the leaderboard cannot be farmed by rebuilding it.
 */
export async function startDailyChallenge(userId: string) {
  const day = dayKey();
  const spec = dailyChallengeSpec(day);
  const existing = await QuizDailyChallenge.findOne({ user: userId, dayKey: day }).lean();
  if (existing) {
    return { quizId: String(existing.quiz), spec, alreadyStarted: true, attemptId: existing.attempt ? String(existing.attempt) : undefined };
  }

  const plan = await getUserPlan(userId);
  const session = await createQuizSession(userId, { ...spec, formats: ["multiple_choice", "true_false", "multi_select"] }, "daily");
  await QuizDailyChallenge.create({ user: userId, dayKey: day, quiz: session.quizId });
  const used = await generationsUsedToday(userId);
  return { quizId: session.quizId, spec, alreadyStarted: false, remainingGenerations: Math.max(0, quizGenerationLimit(plan) - used) };
}

/** Today's daily-challenge leaderboard plus the student's own placing. */
export async function getDailyLeaderboard(userId: string, day = dayKey()) {
  const records = await QuizDailyChallenge.find({ dayKey: day, completedAt: { $ne: null } })
    .sort({ percentage: -1, updatedAt: 1 })
    .limit(50)
    .lean();
  const { User } = await import("../models/User.js");
  const users = await User.find({ _id: { $in: records.map((record) => record.user) }, role: { $nin: ["admin", "super_admin"] } })
    .select("username displayName avatarUrl country totalXp")
    .lean();
  const userById = new Map(users.map((user) => [String(user._id), user]));
  const rows = records
    .filter((record) => userById.has(String(record.user)))
    .map((record, index) => {
      const user = userById.get(String(record.user))!;
      return {
        rank: index + 1,
        userId: String(record.user),
        username: user.username,
        displayName: user.displayName,
        avatar: user.avatarUrl ?? null,
        country: user.country ?? null,
        percentage: record.percentage,
        score: record.score,
        total: record.total,
        xp: record.awardedXp,
        me: String(record.user) === userId,
      };
    });
  return { dayKey: day, rows: rows.slice(0, 50), mine: rows.find((row) => row.me) ?? null, participants: rows.length };
}

/* ---------------------------------------------------------------- admin side */

export async function getBankStats() {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [total, published, drafts, flagged, bySubject, generatedToday, logs, servedAgg] = await Promise.all([
    Question.countDocuments({ source: "ai" }),
    Question.countDocuments({ status: "published", source: "ai" }),
    Question.countDocuments({ status: "draft", source: "ai" }),
    Question.countDocuments({ status: "flagged" }),
    Question.aggregate([
      { $match: { source: "ai" } },
      { $group: { _id: { subject: "$subject", status: "$status" }, count: { $sum: 1 } } },
    ]),
    Question.countDocuments({ source: "ai", createdAt: { $gte: since } }),
    QuizGenerationLog.find({ createdAt: { $gte: since } }).sort({ createdAt: -1 }).limit(50).lean(),
    Question.aggregate([{ $group: { _id: null, served: { $sum: "$served" }, correct: { $sum: "$correctServed" } } }]),
  ]);
  const subjects = new Map<string, { subject: string; published: number; draft: number; flagged: number }>();
  for (const row of bySubject as { _id: { subject: string; status: string }; count: number }[]) {
    const entry = subjects.get(row._id.subject) ?? { subject: row._id.subject, published: 0, draft: 0, flagged: 0 };
    if (row._id.status === "published") entry.published += row.count;
    else if (row._id.status === "draft") entry.draft += row.count;
    else entry.flagged += row.count;
    subjects.set(row._id.subject, entry);
  }
  const served = servedAgg[0] ?? { served: 0, correct: 0 };
  return {
    totals: { generated: total, published, drafts, flagged, generatedLast24h: generatedToday },
    subjects: [...subjects.values()].sort((a, b) => b.published - a.published),
    calibration: {
      served: served.served ?? 0,
      correct: served.correct ?? 0,
      accuracy: served.served ? Math.round(((served.correct ?? 0) / served.served) * 100) : 0,
    },
    generations: logs.map((log) => ({
      id: String(log._id),
      subject: log.subject,
      topic: log.topic,
      difficulty: log.difficulty,
      requested: log.requested,
      generated: log.generated,
      rejected: log.rejected,
      model: log.model,
      durationMs: log.durationMs,
      source: log.source,
      at: log.createdAt?.toISOString(),
    })),
  };
}

export async function listBankQuestions(params: { status?: string; q?: string; page?: number; limit?: number }) {
  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(50, Math.max(1, params.limit ?? 20));
  const query: Record<string, unknown> = { source: "ai" };
  if (params.status && params.status !== "all") query.status = params.status;
  if (params.q?.trim()) {
    const rx = new RegExp(params.q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    query.$or = [{ stem: rx }, { subject: rx }, { topic: rx }];
  }
  const [items, total] = await Promise.all([
    Question.find(query).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Question.countDocuments(query),
  ]);
  return {
    items: items.map((question) => ({
      id: String(question._id),
      subject: question.subject,
      topic: question.topic,
      classLevel: question.classLevel,
      difficulty: question.difficulty,
      type: question.type,
      stem: question.stem,
      options: question.options,
      correctAnswer: question.correctAnswer,
      explanation: question.explanation,
      status: question.status,
      quality: question.quality,
      served: question.served ?? 0,
      correctServed: question.correctServed ?? 0,
      createdAt: question.createdAt?.toISOString(),
    })),
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

/** Admin moderation: publish (approve), flag for review, or reject outright. */
export async function moderateBankQuestion(questionId: string, action: "approve" | "flag" | "reject", reviewerId: string) {
  const question = await Question.findById(questionId);
  if (!question) throw badRequest("Question not found");
  if (action === "approve") {
    question.status = "published";
    question.reviewedBy = reviewerId as never;
    question.reviewedAt = new Date();
    question.quality = { ...(question.quality ?? { score: 80, checks: [], flags: [] }), verifiedBy: "admin" } as never;
  } else if (action === "flag") {
    question.status = "flagged";
    question.reviewedBy = reviewerId as never;
    question.reviewedAt = new Date();
  } else {
    question.status = "rejected";
    question.reviewedBy = reviewerId as never;
    question.reviewedAt = new Date();
  }
  await question.save();
  return { id: String(question._id), status: question.status };
}

/** Pre-generates questions for a topic so the next student gets an instant quiz. */
export async function expandBank(input: { subject: string; topic: string; classLevel?: string; difficulty?: "easy" | "medium" | "hard"; count?: number }) {
  const result = await ensureBankQuestions({
    subject: input.subject,
    topic: input.topic,
    classLevel: input.classLevel,
    difficulty: input.difficulty ?? "medium",
    formats: ["multiple_choice", "true_false", "multi_select"],
    count: Math.min(30, Math.max(3, input.count ?? 10)),
    source: "admin",
  });
  return { prepared: result.questions.length, generated: result.generated, reused: result.reused, rejected: result.rejected, model: result.model };
}

export async function getQuizAnalytics() {
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const [attempts, recentAttempts, challengesToday, dailyParticipation, topTopics, worstTopics] = await Promise.all([
    QuizAttempt.countDocuments({ status: "submitted" }),
    QuizAttempt.find({ status: "submitted", submittedAt: { $gte: since } }).select("score maxScore percentage createdAt").lean(),
    QuizDailyChallenge.countDocuments({ dayKey: dayKey() }),
    QuizDailyChallenge.countDocuments({ dayKey: dayKey(), completedAt: { $ne: null } }),
    QuizTopicStat.find({}).sort({ accuracy: -1, attempts: -1 }).limit(8).lean(),
    QuizTopicStat.find({}).sort({ accuracy: 1, attempts: -1 }).limit(8).lean(),
  ]);
  const avg = recentAttempts.length
    ? Math.round(recentAttempts.reduce((sum, attempt) => sum + (attempt.percentage ?? 0), 0) / recentAttempts.length)
    : 0;
  return {
    totals: { attempts, attemptsLast7d: recentAttempts.length, averagePercentage: avg, dailyParticipantsToday: dailyParticipation, dailyStartedToday: challengesToday },
    strongestTopics: topTopics.map((stat) => ({ subject: stat.subject, topic: stat.topic, accuracy: stat.accuracy, attempts: stat.attempts })),
    weakestTopics: worstTopics.map((stat) => ({ subject: stat.subject, topic: stat.topic, accuracy: stat.accuracy, attempts: stat.attempts })),
  };
}

/** Plan snapshot used by the web builder (limits + what is left today). */
export async function getLabLimits(userId: string) {
  const plan = normalizePlan((await getUserPlan(userId)) as string);
  const used = await generationsUsedToday(userId);
  const limit = quizGenerationLimit(plan);
  return { plan, generationsPerDay: limit, generationsUsed: used, generationsRemaining: Math.max(0, limit - used), maxQuestions: quizMaxQuestions(plan) };
}
