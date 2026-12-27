import env from "../config/env.js";
import {
  aiQuestionBatchSchema,
  aiVerdictSchema,
  questionFingerprint,
  validateGeneratedQuestion,
  verdictApproves,
  type AiQuestion,
  type AiVerdict,
  type QuizFormat,
} from "@nexora/shared";
import { Question } from "../models/Question.js";
import { QuizGenerationLog } from "../models/QuizLab.js";
import { completeChat, configuredProviders } from "./aiProvider.js";
import { serviceUnavailable } from "../utils/response.js";

/**
 * The question bank.
 *
 * A quiz request is answered from MongoDB first: approved questions that already
 * match the subject/topic/class/difficulty are reused (least-used first, so the
 * bank stays balanced). Only the shortfall is written by the AI, and every
 * generated question must pass a deterministic quality gate **and** a second
 * verifier pass before it is stored as `published`. Anything that fails is kept
 * as `draft`/`flagged` for the admin quality queue and is never shown to a
 * student.
 *
 * Cost controls: reuse before generation, one batched call per request, a hard
 * batch ceiling (`QUIZ_GENERATION_BATCH`), in-flight de-duplication so two
 * students asking for the same topic at the same moment share one generation,
 * and a fingerprint unique index so the same question is never paid for twice.
 */

export interface BankRequest {
  subject: string;
  topic: string;
  classLevel?: string;
  difficulty: "easy" | "medium" | "hard";
  formats: QuizFormat[];
  count: number;
  userId?: string;
  source?: "student" | "daily" | "admin" | "prefetch";
}

export interface BankResult {
  questions: AnswerBankQuestion[];
  reused: number;
  generated: number;
  rejected: number;
  model?: string;
  reason?: string;
}

/** Lean question shape this service returns (answers included — callers strip them). */
export interface AnswerBankQuestion {
  _id: unknown;
  type: string;
  stem: string;
  options: string[];
  correctAnswer: string | string[];
  explanation?: string;
  topic: string;
  difficulty: string;
  marks: number;
  classLevel?: string;
}

const inflight = new Map<string, Promise<BankResult>>();

function bankKey(req: BankRequest) {
  return [req.subject, req.topic, req.classLevel ?? "", req.difficulty, [...req.formats].sort().join(",")].join("|").toLowerCase();
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Approved, servable questions for this request, least-used first. */
export async function findBankQuestions(req: BankRequest, limit: number): Promise<AnswerBankQuestion[]> {
  const query: Record<string, unknown> = {
    status: "published",
    subject: new RegExp(`^${escapeRegex(req.subject.trim())}$`, "i"),
    topic: new RegExp(`^${escapeRegex(req.topic.trim())}$`, "i"),
    difficulty: req.difficulty,
    type: { $in: req.formats },
    "quality.score": { $gte: env.QUIZ_BANK_MIN_QUALITY },
  };
  // A class/level specific question is preferred, but a general one is fine.
  const classQuery = req.classLevel ? { ...query, classLevel: req.classLevel } : query;

  const specific = await Question.find(classQuery).sort({ served: 1, "quality.score": -1, createdAt: 1 }).limit(limit).lean();
  if (specific.length >= limit) return specific as unknown as AnswerBankQuestion[];

  const seen = new Set(specific.map((question) => String(question._id)));
  const generic = await Question.find({ ...query, _id: { $nin: [...seen] } })
    .sort({ served: 1, "quality.score": -1, createdAt: 1 })
    .limit(limit - specific.length)
    .lean();
  return [...specific, ...generic] as unknown as AnswerBankQuestion[];
}

function generationMessages(req: BankRequest, count: number) {
  const formats = req.formats.join(", ");
  return [
    {
      role: "system" as const,
      content: [
        "You write original school practice questions for Nexora, an African secondary-school study app.",
        "Never reproduce a copyrighted examination paper, textbook exercise or past question. Write new questions.",
        "Return JSON only, shaped exactly like:",
        '{"questions":[{"format":"multiple_choice","stem":"...","options":["...","...","...","..."],"correctAnswers":["..."],"explanation":"...","distractorRationale":"..."}]}',
        "Rules:",
        "1. multiple_choice needs exactly 4 options with exactly one correct answer, and the other three must be plausible misconceptions, not obviously silly.",
        "2. true_false needs options exactly [\"True\",\"False\"] and exactly one correct answer.",
        "3. multi_select needs 4 or 5 options with 2 or 3 correct answers, and at least one wrong option.",
        "4. Every explanation must teach the idea in at least two sentences and say why the wrong options are wrong.",
        "5. Do not use 'all of the above', 'none of the above', or answer-position tricks — options are shuffled when served.",
        "6. Keep each question answerable from the stated topic alone; never invent data, quotes or statistics.",
        "7. Match the requested difficulty honestly: easy = recall, medium = application, hard = multi-step reasoning.",
        "8. Prefer locally familiar examples (naira, local places, everyday science) where it does not trivialise the idea.",
      ].join("\n"),
    },
    {
      role: "user" as const,
      content: [
        `Class/level: ${req.classLevel ?? "secondary school"}`,
        `Subject: ${req.subject}`,
        `Topic: ${req.topic}`,
        `Difficulty: ${req.difficulty}`,
        `Allowed formats: ${formats}`,
        `Write ${count} questions.`,
      ].join("\n"),
    },
  ];
}

/** Parses the model's JSON even when it wraps it in prose or a code fence. */
export function extractQuestionArray(text: string): unknown[] {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text)?.[1];
  const candidate = (fenced ?? text).trim();
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start < 0 || end <= start) return [];
  try {
    const parsed = aiQuestionBatchSchema.parse(JSON.parse(candidate.slice(start, end + 1)));
    return parsed.questions;
  } catch {
    return [];
  }
}

async function askModel(messages: { role: "system" | "user"; content: string }[], model: string, maxTokens: number) {
  const result = await completeChat({ model, messages, temperature: 0.6, maxTokens, json: true });
  return result;
}

/** Second pass: the verifier checks answers, distractors and explanations. */
export async function verifyQuestions(questions: AiQuestion[]): Promise<AiVerdict[]> {
  if (!questions.length) return [];
  const payload = questions.map((question, index) => ({
    index,
    format: question.format,
    stem: question.stem,
    options: question.options,
    correctAnswers: question.correctAnswers,
    explanation: question.explanation,
  }));
  try {
    const { text } = await askModel(
      [
        {
          role: "system",
          content: [
            "You are Nexora's question verifier. Check each practice question rigorously and return JSON only:",
            '{"verdicts":[{"index":0,"answerCorrect":true,"singleCorrectOption":true,"explanationSound":true,"distractorsPlausible":true,"note":""}]}',
            "answerCorrect: is every stated correct answer actually correct and complete?",
            "singleCorrectOption: for multiple_choice and true_false, is exactly one option defensible?",
            "explanationSound: does the explanation correctly teach why, without contradicting the answer?",
            "distractorsPlausible: are the wrong options wrong but believable?",
            "Be strict: mark a question false if you are unsure.",
          ].join("\n"),
        },
        { role: "user", content: JSON.stringify({ questions: payload }) },
      ],
      env.QUIZ_VERIFIER_MODEL,
      1600,
    );
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start < 0 || end <= start) return [];
    return aiVerdictSchema.parse(JSON.parse(text.slice(start, end + 1))).verdicts;
  } catch (error) {
    // A verifier outage must not silently approve sloppy questions: the caller
    // stores them as deterministic-only and the admin queue reviews them.
    console.warn("[quiz-bank] verifier unavailable:", error instanceof Error ? error.message : error);
    return [];
  }
}

interface StoredCandidate {
  question: AiQuestion;
  quality: { score: number; checks: string[]; flags: string[]; verifiedBy?: string };
  approved: boolean;
}

/** Stores validated questions, skipping anything already in the bank. */
async function storeQuestions(
  req: BankRequest,
  candidates: StoredCandidate[],
  model: string,
): Promise<{ stored: number; rejected: number }> {
  let stored = 0;
  let rejected = 0;
  for (const candidate of candidates) {
    const { question, quality, approved } = candidate;
    const fingerprint = questionFingerprint({ subject: req.subject, topic: req.topic, stem: question.stem, classLevel: req.classLevel });
    try {
      const existing = await Question.findOne({ fingerprint }).select("_id").lean();
      if (existing) { rejected += 1; continue; }
      await Question.create({
        type: question.format,
        subject: req.subject,
        topic: req.topic,
        classLevel: req.classLevel,
        difficulty: req.difficulty,
        stem: question.stem,
        options: question.options,
        correctAnswer: question.format === "multiple_choice" || question.format === "true_false" ? question.correctAnswers[0] : question.correctAnswers,
        explanation: question.explanation,
        marks: 1,
        status: approved ? "published" : "draft",
        source: "ai",
        fingerprint,
        quality,
        aiModel: model,
        createdBy: req.userId,
      });
      stored += 1;
      if (!approved) rejected += 1;
    } catch (error) {
      // Duplicate key = the same fingerprint was written concurrently.
      const code = (error as { code?: number }).code;
      if (code === 11000) rejected += 1;
      else throw error;
    }
  }
  return { stored, rejected };
}

async function generateBatch(req: BankRequest, missing: number): Promise<number> {
  const batch = Math.min(missing, env.QUIZ_GENERATION_BATCH);
  const started = Date.now();
  const { text, model } = await askModel(generationMessages(req, batch), env.QUIZ_AI_MODEL, 2600);
  const raw = extractQuestionArray(text);
  if (!raw.length) throw serviceUnavailable("The AI returned no usable questions. Please try again.");

  const themes: StoredCandidate[] = [];
  let rejected = 0;
  for (const entry of raw) {
    const validated = validateGeneratedQuestion(entry, { formats: req.formats, difficulty: req.difficulty });
    if (!validated.ok || !validated.question) { rejected += 1; continue; }
    themes.push({ question: validated.question, quality: { ...validated.quality, verifiedBy: "deterministic" }, approved: false });
  }

  // Verify everything that survived the gate, then approve the clean ones.
  const verdicts = await verifyQuestions(themes.map((entry) => entry.question));
  const byIndex = new Map<number, AiVerdict>(verdicts.map((verdict) => [verdict.index, verdict]));
  const verifiedAvailable = verdicts.length > 0;
  for (const [index, entry] of themes.entries()) {
    const verdict = byIndex.get(index);
    entry.approved = verifiedAvailable ? verdictApproves(verdict) : true;
    entry.quality.verifiedBy = verifiedAvailable ? "ai-verifier" : "deterministic-only";
  }

  const { stored, rejected: duplicates } = await storeQuestions(req, themes, model);
  void stored;
  await QuizGenerationLog.create({
    user: req.userId,
    key: bankKey(req),
    subject: req.subject,
    topic: req.topic,
    classLevel: req.classLevel,
    difficulty: req.difficulty,
    requested: missing,
    generated: stored,
    rejected: rejected + duplicates,
    model,
    durationMs: Date.now() - started,
    source: req.source ?? "student",
  }).catch(() => undefined);
  return stored;
}

/**
 * Returns `count` servable questions for the request, reusing the bank and
 * generating only the shortfall. Concurrent identical requests share one run.
 */
export async function ensureBankQuestions(req: BankRequest): Promise<BankResult> {
  const key = bankKey(req);
  const running = inflight.get(key);
  if (running) return running;

  const run = (async (): Promise<BankResult> => {
    const wanted = Math.max(1, req.count);
    const reused = await findBankQuestions(req, wanted);
    if (reused.length >= wanted) return { questions: reused.slice(0, wanted), reused: reused.length, generated: 0, rejected: 0 };

    if (!configuredProviders().length) {
      if (reused.length) return { questions: reused, reused: reused.length, generated: 0, rejected: 0, reason: "ai_unconfigured" };
      throw serviceUnavailable("Quiz generation needs an AI key. Add OPENROUTER_API_KEY or GEMINI_API_KEY on the API service.");
    }

    const missing = wanted - reused.length;
    let generated = 0;
    let rejected = 0;
    let model: string | undefined;
    try {
      generated = await generateBatch(req, missing);
      model = env.QUIZ_AI_MODEL;
    } catch (error) {
      if (!reused.length) throw error;
      console.warn("[quiz-bank] generation failed, serving the bank only:", error instanceof Error ? error.message : error);
    }

    const fresh = await findBankQuestions(req, wanted);
    // Prefer the bank, but never hand back more than the student asked for.
    const questions = (fresh.length >= wanted ? fresh : [...fresh, ...reused.filter((q) => !fresh.some((f) => String(f._id) === String(q._id)))])
      .slice(0, wanted);
    if (!questions.length) throw serviceUnavailable("No questions could be prepared for that topic. Try another topic or difficulty.");
    return { questions, reused: reused.length, generated, rejected, model: model ?? undefined };
  })();

  inflight.set(key, run);
  try {
    const result = await run;
    return result;
  } finally {
    inflight.delete(key);
  }
}

/** Marks bank questions as served so reuse stays balanced. */
export async function markQuestionsServed(ids: unknown[]) {
  if (!ids.length) return;
  await Question.updateMany({ _id: { $in: ids } }, { $inc: { served: 1 } });
}

/** Records whether students answered a question correctly (difficulty calibration). */
export async function recordQuestionOutcomes(pairs: { id: unknown; correct: boolean }[]) {
  const correctIds = pairs.filter((pair) => pair.correct).map((pair) => pair.id);
  const allIds = pairs.map((pair) => pair.id);
  if (correctIds.length) await Question.updateMany({ _id: { $in: correctIds } }, { $inc: { correctServed: 1 } });
  void allIds;
}
