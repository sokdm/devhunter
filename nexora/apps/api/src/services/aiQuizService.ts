import env from "../config/env.js";
import { Question } from "../models/Question.js";
import { Quiz } from "../models/Quiz.js";
import { assertAiConfigured, checkUsageLimit } from "./aiTutorService.js";
import { badRequest, serviceUnavailable } from "../utils/response.js";

interface GeneratedQuestion {
  type: "multiple_choice" | "true_false" | "fill_blank" | "matching" | "written";
  stem: string; options?: string[]; correctAnswer: string | string[]; explanation?: string; marks?: number;
}

/** AI drafts only. Every generated question is saved as status=draft and must be
 *  reviewed/approved by an admin or instructor before it can be published. */
export async function generateDraftQuiz(opts: { userId: string; subject: string; topic: string; difficulty: string; count: number; lessonId?: string }) {
  assertAiConfigured();
  await checkUsageLimit(opts.userId);
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.OPENROUTER_API_KEY}`, "Content-Type": "application/json", "X-Title": "Nexora AI Quiz Generation" },
    body: JSON.stringify({
      model: env.OPENROUTER_MODEL || "openai/gpt-4o-mini", temperature: 0.5,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "Generate ORIGINAL practice questions only. Do not reproduce copyrighted examination papers. Return JSON: {questions: [{type, stem, options?, correctAnswer, explanation, marks}]}. Types: multiple_choice (4 options, correctAnswer is one option string), true_false (correctAnswer 'True' or 'False'), fill_blank (correctAnswer string or array of accepted answers), matching (correctAnswer array of 'left::right' pairs), written (correctAnswer is a model answer)." },
        { role: "user", content: `Subject: ${opts.subject}. Topic: ${opts.topic}. Difficulty: ${opts.difficulty}. Count: ${opts.count}.` },
      ],
    }),
  });
  if (!res.ok) throw serviceUnavailable(`AI gateway returned ${res.status}`);
  const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const raw = json.choices?.[0]?.message?.content ?? "";
  let parsed: { questions?: GeneratedQuestion[] };
  try { parsed = JSON.parse(raw); } catch { throw badRequest("The AI returned questions in an unusable format. Please try again."); }
  if (!parsed.questions?.length) throw badRequest("The AI returned no questions. Please try again.");
  const validTypes = ["multiple_choice", "true_false", "fill_blank", "matching", "written"];
  const created = [];
  for (const q of parsed.questions.slice(0, opts.count)) {
    if (!validTypes.includes(q.type) || !q.stem || q.correctAnswer === undefined) continue;
    if (q.type === "multiple_choice" && (!q.options || q.options.length < 2 || !q.options.includes(q.correctAnswer as string))) continue;
    if (q.type === "true_false" && !["True", "False"].includes(q.correctAnswer as string)) continue;
    created.push(await Question.create({
      type: q.type, subject: opts.subject, topic: opts.topic, difficulty: opts.difficulty,
      stem: q.stem, options: q.options ?? [], correctAnswer: q.correctAnswer,
      explanation: q.explanation, marks: q.marks ?? 1, status: "draft", source: "ai",
      createdBy: opts.userId, lesson: opts.lessonId,
    }));
  }
  if (!created.length) throw badRequest("Generated questions failed validation. Please try again.");
  const quiz = await Quiz.create({
    title: `${opts.subject}: ${opts.topic} (AI draft)`, subject: opts.subject, topic: opts.topic,
    difficulty: opts.difficulty, type: "practice", status: "draft",
    questionIds: created.map((q) => q._id), createdBy: opts.userId, generatedByAi: true, lesson: opts.lessonId,
  });
  return { quiz, questions: created, requiresReview: true };
}
