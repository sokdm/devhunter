import { z } from "zod";

export const LEARNING_CATEGORIES = ["academic", "programming", "technology", "business", "entrepreneurship", "languages", "professional_skills"] as const;
export type LearningCategory = (typeof LEARNING_CATEGORIES)[number];

export const QUESTION_TYPES = ["multiple_choice", "true_false", "multi_select", "fill_blank", "matching", "written"] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const EXAM_CATEGORIES = ["WAEC", "NECO", "JAMB", "SAT", "general_school", "international"] as const;
export type ExamCategory = (typeof EXAM_CATEGORIES)[number];

export const TUTOR_MODES = ["general", "mathematics", "science", "languages", "programming", "exam_prep"] as const;
export type TutorMode = (typeof TUTOR_MODES)[number];
export const TUTOR_LEVELS = ["simpler", "standard", "advanced"] as const;
export type TutorLevel = (typeof TUTOR_LEVELS)[number];

export const CONTENT_BLOCK_TYPES = ["text", "image", "video", "audio", "diagram", "exercise"] as const;
export type ContentBlockType = (typeof CONTENT_BLOCK_TYPES)[number];

export interface ContentBlock {
  type: ContentBlockType;
  text?: string;
  url?: string;
  caption?: string;
  exercise?: {
    kind: "multiple_choice" | "fill_blank" | "matching" | "true_false" | "written" | "step_by_step";
    prompt: string;
    options?: string[];
    correctAnswer?: string | string[];
    pairs?: { left: string; right: string }[];
    explanation?: string;
    steps?: string[];
  };
}

export const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function shuffle<T>(arr: readonly T[], rng: () => number = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Pure, server-side marking. Answers are opaque values supplied by the client;
 *  correctness is only ever decided here, against stored answers. */
export interface StoredQuestion {
  type: QuestionType;
  correctAnswer: string | string[];
  options?: string[];
  marks?: number;
}
export interface MarkedResult {
  questionIndex: number;
  correct: boolean | null; // null = manual marking required (written)
  marksAwarded: number;
  maxMarks: number;
  explanation?: string;
}
export function markAnswers(questions: StoredQuestion[], answers: Record<string, unknown>, explanations?: Record<string, string>): MarkedResult[] {
  return questions.map((q, index) => {
    const maxMarks = q.marks ?? 1;
    const raw = answers[String(index)] ?? answers[`q${index}`];
    if (q.type === "written") return { questionIndex: index, correct: null, marksAwarded: 0, maxMarks, explanation: explanations?.[String(index)] };
    let correct = false;
    if (q.type === "multiple_choice" || q.type === "true_false") {
      correct = String(raw) === String(q.correctAnswer);
    } else if (q.type === "multi_select") {
      // Correctness is by set, never by order: every expected option and nothing else.
      const expected = Array.isArray(q.correctAnswer) ? q.correctAnswer : [q.correctAnswer];
      correct = Array.isArray(raw)
        && new Set(raw.map((value) => String(value).trim().toLowerCase())).size === new Set(expected.map((value) => String(value).trim().toLowerCase())).size
        && expected.every((value) => (raw as unknown[]).some((given) => String(given).trim().toLowerCase() === String(value).trim().toLowerCase()));
    } else if (q.type === "fill_blank") {
      const accepted = Array.isArray(q.correctAnswer) ? q.correctAnswer : [q.correctAnswer];
      correct = accepted.some((a) => String(raw ?? "").trim().toLowerCase() === String(a).trim().toLowerCase());
    } else if (q.type === "matching") {
      const given = raw as Record<string, string> | undefined;
      const expected = Array.isArray(q.correctAnswer) ? q.correctAnswer : [];
      correct = Boolean(given) && expected.every((pair) => {
        const [left, right] = pair.split("::");
        return given?.[left] === right;
      });
    }
    return { questionIndex: index, correct, marksAwarded: correct ? maxMarks : 0, maxMarks, explanation: explanations?.[String(index)] };
  });
}

export function scoreFromResults(results: MarkedResult[]) {
  const total = results.reduce((s, r) => s + r.maxMarks, 0);
  const earned = results.reduce((s, r) => s + r.marksAwarded, 0);
  const pending = results.filter((r) => r.correct === null).length;
  return { earned, total, percentage: total ? Math.round((earned / total) * 100) : 0, pendingManual: pending };
}

/** Rule-based progression: a lesson is locked until every prerequisite is completed. */
export function isLessonLocked(prerequisites: readonly string[], completedLessonIds: readonly string[]): boolean {
  return prerequisites.some((id) => !completedLessonIds.includes(id));
}

export interface TopicStat { topic: string; subject: string; attempts: number; accuracy: number; lastAttemptedAt: string }
export interface AdaptiveRecommendation {
  kind: "revision" | "easier" | "practice" | "challenge" | "continue";
  title: string;
  reason: string;
  topic?: string;
  subject?: string;
  difficulty?: Difficulty;
}
/** Fixed, documented rules (not an ML model):
 *  - accuracy < 50% on a topic with >= 2 attempts -> revision + easier explanations
 *  - 50-79% -> extra practice on that topic
 *  - >= 85% with >= 3 attempts -> harder challenge questions
 *  - no data -> continue the next available lesson */
export function buildAdaptiveRecommendations(stats: TopicStat[], nextLessonTitle?: string): AdaptiveRecommendation[] {
  const recs: AdaptiveRecommendation[] = [];
  const sorted = [...stats].sort((a, b) => a.accuracy - b.accuracy);
  for (const s of sorted) {
    if (s.attempts >= 2 && s.accuracy < 50) recs.push({ kind: "revision", title: `Revise ${s.topic}`, reason: `${s.accuracy}% accuracy across ${s.attempts} attempts — start with a simpler explanation and retry.`, topic: s.topic, subject: s.subject, difficulty: "easy" });
    else if (s.attempts >= 2 && s.accuracy < 80) recs.push({ kind: "practice", title: `Practice ${s.topic}`, reason: `${s.accuracy}% accuracy — targeted practice should consolidate this topic.`, topic: s.topic, subject: s.subject, difficulty: "medium" });
    else if (s.attempts >= 3 && s.accuracy >= 85) recs.push({ kind: "challenge", title: `Challenge yourself: ${s.topic}`, reason: `${s.accuracy}% accuracy — try harder questions to stretch beyond mastery.`, topic: s.topic, subject: s.subject, difficulty: "hard" });
    if (recs.length >= 4) break;
  }
  if (!recs.length && nextLessonTitle) recs.push({ kind: "continue", title: nextLessonTitle, reason: "Continue where you left off — your next available lesson." });
  if (!recs.length) recs.push({ kind: "continue", title: "Start a course", reason: "No attempt history yet. Complete a lesson to unlock personalised recommendations." });
  return recs.slice(0, 4);
}

export function computeSubjectStats(attempts: { subject: string; correct: number; total: number; timeSpentSeconds: number; at: string }[]) {
  const bySubject = new Map<string, { correct: number; total: number; time: number; count: number }>();
  for (const a of attempts) {
    const cur = bySubject.get(a.subject) ?? { correct: 0, total: 0, time: 0, count: 0 };
    cur.correct += a.correct; cur.total += a.total; cur.time += a.timeSpentSeconds; cur.count += 1;
    bySubject.set(a.subject, cur);
  }
  return [...bySubject.entries()].map(([subject, v]) => ({
    subject, attempts: v.count, accuracy: v.total ? Math.round((v.correct / v.total) * 100) : 0,
    totalTimeSeconds: v.time, totalQuestions: v.total,
  })).sort((a, b) => b.accuracy - a.accuracy);
}

// ---------- Validation ----------
const subjectName = z.string().trim().min(2).max(60);
export const subjectCreateSchema = z.object({ name: subjectName, category: z.enum(LEARNING_CATEGORIES).default("academic"), description: z.string().max(500).optional() });
export const courseCreateSchema = z.object({
  title: z.string().trim().min(3).max(120), description: z.string().max(1000).optional(),
  subject: z.string().trim().min(2).max(60), category: z.enum(LEARNING_CATEGORIES).default("academic"),
  level: z.enum(["primary", "secondary", "high_school", "undergraduate", "postgraduate", "self_learner"]),
  xpReward: z.number().int().min(0).max(5000).default(0), isPublished: z.boolean().default(false),
});
export const moduleCreateSchema = z.object({ title: z.string().trim().min(2).max(120), order: z.number().int().min(1), objectives: z.array(z.string().max(200)).max(10).default([]) });
export const contentBlockSchema = z.object({
  type: z.enum(CONTENT_BLOCK_TYPES), text: z.string().max(10000).optional(), url: z.string().url().max(500).optional(),
  caption: z.string().max(300).optional(),
  exercise: z.object({
    kind: z.enum(["multiple_choice", "fill_blank", "matching", "true_false", "written", "step_by_step"]),
    prompt: z.string().min(3).max(1000), options: z.array(z.string().max(300)).max(8).optional(),
    correctAnswer: z.union([z.string(), z.array(z.string())]).optional(),
    pairs: z.array(z.object({ left: z.string().max(100), right: z.string().max(100) })).max(8).optional(),
    explanation: z.string().max(1000).optional(), steps: z.array(z.string().max(300)).max(10).optional(),
  }).optional(),
});
export const lessonCreateSchema = z.object({
  title: z.string().trim().min(3).max(140), order: z.number().int().min(1), xpReward: z.number().int().min(0).max(500).default(10),
  durationMinutes: z.number().int().min(1).max(240).default(5), contentType: z.enum(["lesson", "quiz", "video", "practice"]).default("lesson"),
  module: z.string().optional(), prerequisites: z.array(z.string()).max(10).default([]),
  objectives: z.array(z.string().max(200)).max(10).default([]), blocks: z.array(contentBlockSchema).max(40).default([]),
  isPublished: z.boolean().default(true),
});
export const questionSchema = z.object({
  type: z.enum(QUESTION_TYPES), subject: z.string().trim().min(2).max(60), topic: z.string().trim().min(2).max(120),
  difficulty: z.enum(DIFFICULTIES).default("medium"), stem: z.string().trim().min(5).max(2000),
  options: z.array(z.string().trim().min(1).max(300)).max(8).optional(),
  correctAnswer: z.union([z.string(), z.array(z.string())]),
  explanation: z.string().max(2000).optional(), marks: z.number().int().min(1).max(20).default(1),
  lesson: z.string().optional(), status: z.enum(["draft", "published"]).default("draft"),
});
export const quizCreateSchema = z.object({
  title: z.string().trim().min(3).max(140), description: z.string().max(1000).optional(),
  subject: z.string().trim().min(2).max(60), topic: z.string().trim().max(120).optional(),
  course: z.string().optional(), lesson: z.string().optional(),
  type: z.enum(["practice", "timed", "exam_prep"]).default("practice"),
  timeLimitSeconds: z.number().int().min(0).max(14400).default(0),
  passMark: z.number().int().min(0).max(100).default(50),
  selection: z.enum(["all", "random"]).default("all"), questionCount: z.number().int().min(1).max(100).default(10),
  difficulty: z.enum(DIFFICULTIES).optional(), status: z.enum(["draft", "published"]).default("draft"),
  questionIds: z.array(z.string()).max(200).default([]),
});
export const quizAnswerSchema = z.object({ answers: z.record(z.string(), z.unknown()) });
export const examSectionSchema = z.object({ title: z.string().min(2).max(120), instructions: z.string().max(1000).optional(), timeLimitSeconds: z.number().int().min(0).max(14400).default(0), questionIds: z.array(z.string()).max(200).default([]) });
export const examCreateSchema = z.object({
  title: z.string().trim().min(3).max(140), category: z.enum(EXAM_CATEGORIES), description: z.string().max(1000).optional(),
  subject: z.string().trim().min(2).max(60), instructions: z.string().max(2000).optional(),
  opensAt: z.string().datetime(), closesAt: z.string().datetime(), durationSeconds: z.number().int().min(60).max(21600).default(3600),
  passMark: z.number().int().min(0).max(100).default(50), requiresRegistration: z.boolean().default(true),
  status: z.enum(["draft", "published", "closed"]).default("draft"), sections: z.array(examSectionSchema).min(1).max(10),
});
export const manualMarkSchema = z.object({ marksAwarded: z.number().int().min(0), feedback: z.string().max(1000).optional() });
/** Cheapest capable model; matches the Free default in the tutor catalogue. */
export const DEFAULT_TUTOR_MODEL = "google/gemini-2.5-flash-lite";

/**
 * Premium-tier tutor models. These are the paid/flagship models shown with a
 * "Premium" badge in the AI tutor. All models are selectable for now — the
 * free-user lock lives in the API (`assertTutorModelAllowed`) and will be
 * switched on once subscription tiers exist. Adjust the list freely; matching
 * is by OpenRouter id prefix.
 */
// Matched with regexes so that e.g. "openai/gpt-4o" matches but
// "openai/gpt-4o-mini" (the default) does not.
export const PREMIUM_TUTOR_MODEL_PATTERNS: RegExp[] = [
  /^openai\/gpt-4o(?::|$)/, /^openai\/gpt-5/, /^openai\/o1/, /^openai\/o3/, /^openai\/o4/,
  /^anthropic\/claude-(sonnet-4|opus-4|3\.5-sonnet)/,
  /^google\/gemini-2\.5-pro/, /^google\/gemini-2\.0-pro/,
  /^x-ai\/grok-4/, /^deepseek\/deepseek-r1/, /^deepseek\/deepseek-chat-v3/,
  /^meta-llama\/llama-4/, /^meta-llama\/llama-3\.3-70b/, /^mistralai\/mistral-large/,
];

export function isPremiumTutorModel(id: string): boolean {
  return PREMIUM_TUTOR_MODEL_PATTERNS.some((pattern) => pattern.test(id));
}

export const tutorMessageSchema = z.object({
  conversationId: z.string().optional(), message: z.string().trim().min(1).max(4000),
  mode: z.enum(TUTOR_MODES).default("general"), level: z.enum(TUTOR_LEVELS).default("standard"),
  subject: z.string().trim().max(60).optional(), channel: z.enum(["text", "voice"]).default("text"),
  // Optional model preference. It is never trusted: the server resolves it
  // against the allowlist and falls back to the configured default, so a stale
  // value saved in the browser can never break every tutor request.
  model: z
    .string()
    .trim()
    .max(120)
    .optional()
    // Any unusable value (wrong type, too long) is treated as "no preference"
    // instead of failing the whole request — the server then uses its default.
    .catch(undefined),
});
export const generateQuizSchema = z.object({
  subject: z.string().trim().min(2).max(60), topic: z.string().trim().min(2).max(120),
  difficulty: z.enum(DIFFICULTIES).default("medium"), count: z.number().int().min(3).max(10).default(5),
  lessonId: z.string().optional(),
});
export const notificationPrefsSchema = z.object({
  dailyGoals: z.boolean().optional(), incompleteLessons: z.boolean().optional(), newCourses: z.boolean().optional(),
  examSchedules: z.boolean().optional(), examResults: z.boolean().optional(), revision: z.boolean().optional(), aiUpdates: z.boolean().optional(),
  friendRequests: z.boolean().optional(),
  groupActivity: z.boolean().optional(),
  repliesAndReactions: z.boolean().optional(),
  announcements: z.boolean().optional(),
});
export type QuestionInput = z.infer<typeof questionSchema>;
export type QuizInput = z.infer<typeof quizCreateSchema>;
export type ExamInput = z.infer<typeof examCreateSchema>;
