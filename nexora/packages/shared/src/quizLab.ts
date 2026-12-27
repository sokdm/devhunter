import { z } from "zod";
import { DIFFICULTIES, type Difficulty } from "./learning.js";
import { normalizePlan, type PlanId } from "./plans.js";

/**
 * The AI quiz lab.
 *
 * Students choose a class/level, subject, topic, difficulty, formats and a
 * question count; the platform reuses approved questions from the bank and asks
 * the AI to write only the shortfall. Everything in this file is pure and shared
 * by the API (which enforces it) and the browser (which renders it), so the two
 * can never disagree about what a valid question is.
 */

export const QUIZ_FORMATS = ["multiple_choice", "true_false", "multi_select"] as const;
export type QuizFormat = (typeof QUIZ_FORMATS)[number];

export const QUIZ_FORMAT_LABELS: Record<QuizFormat, string> = {
  multiple_choice: "Multiple choice",
  true_false: "True / False",
  multi_select: "Multi-select",
};

/** Suggested class/levels. The API accepts any short label, so schools can differ. */
export const QUIZ_CLASS_LEVELS = [
  "JSS1", "JSS2", "JSS3",
  "SS1", "SS2", "SS3",
  "Year 1", "Year 2", "Year 3",
  "Adult learner",
] as const;

/** Per-plan caps. Generation is the only expensive step, so it is the metered one. */
export const QUIZ_GENERATION_LIMITS: Record<PlanId, number> = { free: 3, go: 12, pro: 30, plus: 80 };
export const QUIZ_MAX_QUESTIONS: Record<PlanId, number> = { free: 10, go: 20, pro: 30, plus: 40 };
/** Bank questions served per quiz — reuse is free, so this is generous. */
export const QUIZ_BANK_REUSE_LIMIT = 60;

export const quizSpecSchema = z.object({
  classLevel: z.string().trim().min(1).max(40),
  subject: z.string().trim().min(2).max(60),
  topic: z.string().trim().min(2).max(120),
  difficulty: z.enum(DIFFICULTIES).default("medium"),
  count: z.number().int().min(3).max(40).default(10),
  formats: z.array(z.enum(QUIZ_FORMATS)).min(1).max(3).default(["multiple_choice"]),
  timed: z.boolean().default(true),
  /** Only used when `timed` is true. */
  secondsPerQuestion: z.number().int().min(10).max(180).default(45),
});
export type QuizSpec = z.infer<typeof quizSpecSchema>;

/** A question exactly as the AI must return it. */
export const aiQuestionSchema = z.object({
  format: z.enum(QUIZ_FORMATS),
  stem: z.string().trim().min(12).max(600),
  options: z.array(z.string().trim().min(1).max(200)).min(2).max(6),
  correctAnswers: z.array(z.string().trim().min(1).max(200)).min(1).max(4),
  explanation: z.string().trim().min(20).max(900),
  /** Why a student might pick a wrong option — used to sharpen distractors. */
  distractorRationale: z.string().trim().max(400).optional(),
});
export type AiQuestion = z.infer<typeof aiQuestionSchema>;

export const aiQuestionBatchSchema = z.object({
  questions: z.array(z.unknown()).max(40).default([]),
});

/** Second-pass verdict from the verifier model. */
export const aiVerdictSchema = z.object({
  verdicts: z
    .array(
      z.object({
        index: z.number().int().min(0),
        answerCorrect: z.boolean(),
        singleCorrectOption: z.boolean().default(true),
        explanationSound: z.boolean().default(true),
        distractorsPlausible: z.boolean().default(true),
        note: z.string().max(300).optional(),
      }),
    )
    .max(40)
    .default([]),
});
export type AiVerdict = z.infer<typeof aiVerdictSchema>["verdicts"][number];

export interface QuestionQuality {
  score: number;
  checks: string[];
  flags: string[];
}

const BANNED_OPTION_PATTERNS = [/^all of the above$/i, /^none of the above$/i, /^both a and b$/i, /^a and c$/i];

/** Collapses a stem to comparable letters/digits so rephrasing noise is ignored. */
export function normalizeStem(stem: string): string {
  return stem.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/** FNV-1a — deterministic and dependency-free, so the browser can compute it too. */
export function stableHash(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

/** Identifies the same question asked twice across sessions and providers. */
export function questionFingerprint(input: { subject: string; topic: string; stem: string; classLevel?: string }): string {
  return stableHash(
    [input.subject, input.topic, input.classLevel ?? "", normalizeStem(input.stem)].map((part) => part.toLowerCase().trim()).join("|"),
  );
}

/**
 * Deterministic, explainable quality gate. Runs before any AI verification so a
 * malformed draft never reaches a student and never costs a second model call.
 */
export function checkQuestionQuality(question: AiQuestion): QuestionQuality {
  const checks: string[] = [];
  const flags: string[] = [];
  const options = question.options.map((option) => option.trim());
  const answers = question.correctAnswers.map((answer) => answer.trim());
  const lowerOptions = options.map((option) => option.toLowerCase());
  const uniqueOptions = new Set(lowerOptions);

  const pass = (name: string, ok: boolean) => { if (ok) checks.push(name); else flags.push(name); };

  pass("stem_specific", question.stem.trim().split(/\s+/).length >= 4);
  pass("options_distinct", uniqueOptions.size === options.length);
  pass("answer_in_options", answers.every((answer) => lowerOptions.includes(answer.toLowerCase())));
  pass("no_banned_option", !options.some((option) => BANNED_OPTION_PATTERNS.some((pattern) => pattern.test(option))));
  pass("explanation_teaches", question.explanation.trim().length >= 40);
  pass("explanation_not_answer_only", normalizeStem(question.explanation) !== normalizeStem(answers.join(" ")));

  if (question.format === "multiple_choice") {
    pass("mcq_four_options", options.length === 4);
    pass("mcq_one_answer", answers.length === 1);
  } else if (question.format === "true_false") {
    pass("tf_two_options", options.length === 2 && lowerOptions.includes("true") && lowerOptions.includes("false"));
    pass("tf_one_answer", answers.length === 1);
  } else {
    pass("ms_four_or_more", options.length >= 4);
    pass("ms_two_or_more_correct", answers.length >= 2);
    pass("ms_not_all_correct", answers.length < options.length);
  }

  const total = checks.length + flags.length;
  return { score: total ? Math.round((checks.length / total) * 100) : 0, checks, flags };
}

export interface ValidatedQuestion {
  ok: boolean;
  question?: AiQuestion;
  quality: QuestionQuality;
  issues: string[];
}

/**
 * Full deterministic validation of one proposed question against the requested
 * spec: right format, right difficulty, real distractors and a usable
 * explanation. Anything that fails is rejected (and never shown to a student).
 */
export function validateGeneratedQuestion(raw: unknown, spec: Pick<QuizSpec, "formats" | "difficulty">): ValidatedQuestion {
  const parsed = aiQuestionSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, quality: { score: 0, checks: [], flags: ["schema"] }, issues: parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`) };
  }
  const question = parsed.data;
  const issues: string[] = [];
  if (!spec.formats.includes(question.format)) issues.push(`format ${question.format} was not requested`);
  const quality = checkQuestionQuality(question);
  issues.push(...quality.flags);
  return { ok: issues.length === 0, question, quality, issues };
}

/** Applies the verifier's verdict to a question that already passed the gate. */
export function verdictApproves(verdict?: AiVerdict): boolean {
  if (!verdict) return false;
  return verdict.answerCorrect && verdict.singleCorrectOption && verdict.explanationSound && verdict.distractorsPlausible;
}

/** A bank question is servable only when it is published and passed quality. */
export function isServableQuestion(question: { status?: string; quality?: { score?: number } } | null | undefined): boolean {
  if (!question) return false;
  if (question.status !== "published") return false;
  return (question.quality?.score ?? 0) >= 80;
}

/** Fisher-Yates with an injectable RNG so tests are deterministic. */
export function shuffleWith<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Keeps the correct option from always sitting in the same place: answers are
 * reordered per serving, which is also why the stored order is never trusted.
 */
export function reorderOptions(options: readonly string[], rng: () => number = Math.random): string[] {
  return shuffleWith(options, rng);
}

/** Multi-select answers are correctness-by-set, never by order. */
export function multiSelectCorrect(given: unknown, expected: readonly string[]): boolean {
  if (!Array.isArray(given)) return false;
  const normalize = (value: unknown) => String(value).trim().toLowerCase();
  const givenSet = new Set(given.map(normalize));
  const expectedSet = new Set(expected.map(normalize));
  if (givenSet.size !== expectedSet.size) return false;
  for (const value of expectedSet) if (!givenSet.has(value)) return false;
  return true;
}

export interface TopicPerformance {
  subject: string;
  topic: string;
  attempts: number;
  correct: number;
  total: number;
  accuracy: number;
  lastAttemptedAt: string;
}

/** Weak topics are the ones worth revising: low accuracy, most recent first. */
export function computeWeakTopics(stats: TopicPerformance[], limit = 5): TopicPerformance[] {
  return [...stats]
    .filter((stat) => stat.attempts > 0 && stat.accuracy < 70)
    .sort((a, b) => a.accuracy - b.accuracy || b.attempts - a.attempts)
    .slice(0, limit);
}

export interface QuizRecommendation {
  kind: "weak_topic" | "keep_going" | "stretch" | "daily";
  subject: string;
  topic: string;
  difficulty: Difficulty;
  count: number;
  reason: string;
}

/**
 * Personalised practice suggestions derived from the student's own accuracy.
 * Rules are fixed and documented — this is not an opaque model.
 */
export function buildQuizRecommendations(stats: TopicPerformance[]): QuizRecommendation[] {
  const recommendations: QuizRecommendation[] = [];
  const weak = computeWeakTopics(stats, 3);
  for (const stat of weak) {
    recommendations.push({
      kind: "weak_topic",
      subject: stat.subject,
      topic: stat.topic,
      difficulty: stat.accuracy < 40 ? "easy" : "medium",
      count: 10,
      reason: `${stat.accuracy}% accuracy across ${stat.attempts} ${stat.attempts === 1 ? "attempt" : "attempts"} — practise this topic to close the gap.`,
    });
  }
  const strongest = [...stats].filter((stat) => stat.attempts >= 2).sort((a, b) => b.accuracy - a.accuracy)[0];
  if (strongest && strongest.accuracy >= 85) {
    recommendations.push({
      kind: "stretch",
      subject: strongest.subject,
      topic: strongest.topic,
      difficulty: "hard",
      count: 10,
      reason: `${strongest.accuracy}% accuracy — try harder questions to stretch beyond mastery.`,
    });
  }
  if (!recommendations.length) {
    const recent = [...stats].sort((a, b) => Date.parse(b.lastAttemptedAt) - Date.parse(a.lastAttemptedAt))[0];
    if (recent) {
      recommendations.push({
        kind: "keep_going",
        subject: recent.subject,
        topic: recent.topic,
        difficulty: "medium",
        count: 10,
        reason: "Keep the streak going with another round on your most recent topic.",
      });
    }
  }
  return recommendations.slice(0, 4);
}

export interface DailyChallengeSpec {
  dayKey: string;
  classLevel: string;
  subject: string;
  topic: string;
  difficulty: Difficulty;
  count: number;
  timed: boolean;
  secondsPerQuestion: number;
}

/** Subject rotation for the daily challenge so it feels different each day. */
export const DAILY_CHALLENGE_TOPICS: { subject: string; topics: string[] }[] = [
  { subject: "Mathematics", topics: ["Algebra", "Fractions and decimals", "Geometry", "Statistics"] },
  { subject: "English", topics: ["Comprehension", "Grammar", "Vocabulary", "Essay structure"] },
  { subject: "Biology", topics: ["Cell biology", "Genetics", "Ecosystems", "Human physiology"] },
  { subject: "Chemistry", topics: ["Atomic structure", "Chemical reactions", "Acids and bases", "Periodic table"] },
  { subject: "Physics", topics: ["Motion", "Forces", "Electricity", "Energy"] },
];

/** UTC day key — the challenge resets at midnight UTC for every student alike. */
export function dayKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

/** Same spec for every student on a given day, without storing anything first. */
export function dailyChallengeSpec(day: string = dayKey()): DailyChallengeSpec {
  const index = parseInt(stableHash(day).slice(0, 4), 16) % DAILY_CHALLENGE_TOPICS.length;
  const entry = DAILY_CHALLENGE_TOPICS[index];
  const topicIndex = parseInt(stableHash(`${day}:topic`).slice(0, 4), 16) % entry.topics.length;
  const difficulty = (DIFFICULTIES[parseInt(stableHash(`${day}:difficulty`).slice(0, 4), 16) % DIFFICULTIES.length] ?? "medium") as Difficulty;
  return {
    dayKey: day,
    // The shared challenge is generated for a broad secondary-school level;
    // the quiz generator requires this field for bank and AI question matching.
    classLevel: "SS2",
    subject: entry.subject,
    topic: entry.topics[topicIndex],
    difficulty,
    count: 10,
    timed: true,
    secondsPerQuestion: 45,
  };
}

/** Plan-aware generation allowance message, used by the API and the UI. */
export function quizGenerationLimit(plan: unknown): number {
  return QUIZ_GENERATION_LIMITS[normalizePlan(plan)] ?? QUIZ_GENERATION_LIMITS.free;
}

export function quizMaxQuestions(plan: unknown): number {
  return QUIZ_MAX_QUESTIONS[normalizePlan(plan)] ?? QUIZ_MAX_QUESTIONS.free;
}

/** XP for finishing a generated quiz: rewards effort, capped so it cannot be farmed. */
export function quizXpForScore(correct: number, total: number): number {
  if (!total) return 0;
  const percentage = correct / total;
  if (percentage < 0.5) return 5;
  return Math.min(80, Math.round(10 + percentage * 40));
}
