import env from "../config/env.js";
import { DEFAULT_TUTOR_MODEL, isPremiumTutorModel } from "@nexora/shared";
import { AiUsage, TutorConversation, TutorMessage } from "../models/Tutor.js";
import { recordEvent } from "../models/Progress.js";
import { badRequest, serviceUnavailable } from "../utils/response.js";

export const TUTOR_SYSTEM_PROMPTS: Record<string, string> = {
  general: "Your name is Tessa. You are Nexora's warm, natural AI tutor. Speak conversationally, explain concepts step by step, and ask one follow-up question. Never write assessed work for the student.",
  mathematics: "You are Nexora's mathematics tutor. Work problems step by step, showing each step and checking understanding. Use plain language, then formal notation. Never give only the final answer.",
  science: "You are Nexora's science tutor. Explain with everyday examples first, then the underlying principle. Encourage observation and questioning. Never give only the final answer.",
  languages: "You are Nexora's language tutor. Correct gently, teach patterns, and invite the student to practise sentences. Prefer short, conversational examples.",
  programming: "You are Nexora's programming tutor. Teach with small runnable examples and explain why each line works. Ask the student to predict the output before running it.",
  exam_prep: "You are Nexora's exam-preparation tutor. Teach how to approach the question, common traps, and mark-scheme style points. Do not reproduce copyrighted examination papers.",
};
export const LEVEL_INSTRUCTIONS: Record<string, string> = {
  simpler: "Use the simplest possible explanation, short sentences and one idea at a time.",
  standard: "Use a clear, school-level explanation with an example.",
  advanced: "Go deeper: include edge cases, alternative methods and why they work.",
};

export function assertAiConfigured() {
  if (!env.OPENROUTER_API_KEY) throw serviceUnavailable("AI tutoring is not configured yet (OpenRouter API key missing).");
}
export async function checkUsageLimit(userId: string) {
  const day = new Date().toISOString().slice(0, 10);
  const usage = await AiUsage.findOneAndUpdate({ user: userId, day }, { $inc: { count: 1 } }, { upsert: true, new: true, setDefaultsOnInsert: true });
  if (usage.count > env.AI_DAILY_LIMIT) {
    await AiUsage.updateOne({ _id: usage._id }, { $inc: { count: -1 } });
    throw badRequest(`Daily AI tutor limit reached (${env.AI_DAILY_LIMIT} messages). Please try again tomorrow.`);
  }
  return usage;
}
export async function getUsage(userId: string) {
  const day = new Date().toISOString().slice(0, 10);
  const usage = await AiUsage.findOne({ user: userId, day }).lean();
  return { used: usage?.count ?? 0, limit: env.AI_DAILY_LIMIT, remaining: Math.max(0, env.AI_DAILY_LIMIT - (usage?.count ?? 0)) };
}

export interface ModelInfo { id: string; name?: string; contextLength?: number; premium: boolean; isDefault: boolean }
function toModelInfo(id: string, name?: string, contextLength?: number): ModelInfo {
  return { id, name, contextLength, premium: isPremiumTutorModel(id), isDefault: id === (env.OPENROUTER_MODEL || DEFAULT_TUTOR_MODEL) };
}

export async function listModels(): Promise<{ models: ModelInfo[]; source: "openrouter" | "configured" }> {
  if (!env.OPENROUTER_API_KEY) return { models: [], source: "configured" };
  try {
    const res = await fetch("https://openrouter.ai/api/v1/models", { headers: { Authorization: `Bearer ${env.OPENROUTER_API_KEY}` } });
    if (!res.ok) throw new Error(String(res.status));
    const json = (await res.json()) as { data?: { id: string; name?: string; context_length?: number }[] };
    const models = (json.data ?? []).slice(0, 40).map((m) => toModelInfo(m.id, m.name, m.context_length));
    if (env.OPENROUTER_MODEL && !models.some((m) => m.id === env.OPENROUTER_MODEL)) models.unshift(toModelInfo(env.OPENROUTER_MODEL));
    // Default first, then free models, then premium ones.
    const rank = (m: ModelInfo) => (m.isDefault ? 0 : m.premium ? 2 : 1);
    return { models: models.sort((a, b) => rank(a) - rank(b)), source: "openrouter" };
  } catch {
    return { models: env.OPENROUTER_MODEL ? [toModelInfo(env.OPENROUTER_MODEL)] : [], source: "configured" };
  }
}

/** A requested model wins only if it looks like a valid OpenRouter id. */
export function resolveTutorModel(requested?: string): string {
  if (requested && /^[a-zA-Z0-9._:/-]+$/.test(requested) && requested.length <= 120) return requested;
  return env.OPENROUTER_MODEL || DEFAULT_TUTOR_MODEL;
}

/**
 * Access gate for tutor models. All models are allowed for now.
 * TODO (subscriptions): when tiers exist, throw 403 here for premium
 * models (`isPremiumTutorModel`) when the user is on a free plan.
 */
export function assertTutorModelAllowed(_model: string): void {
  // Intentionally open until subscription tiers are introduced.
}

export async function ensureConversation(userId: string, conversationId?: string, mode = "general", level = "standard", subject?: string, channel = "text") {
  if (conversationId) {
    const conv = await TutorConversation.findOne({ _id: conversationId, user: userId });
    if (!conv) throw badRequest("Conversation not found");
    return conv;
  }
  return TutorConversation.create({ user: userId, mode, level, subject, channel, title: "New conversation" });
}

export async function buildContext(conversationId: string, limit = 10) {
  const history = await TutorMessage.find({ conversation: conversationId }).sort({ createdAt: -1, _id: -1 }).limit(limit).lean();
  return history.reverse().map((m) => ({ role: m.role, content: m.content }));
}

async function callOpenRouter(messages: { role: string; content: string }[], model: string, stream: boolean): Promise<Response> {
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.OPENROUTER_API_KEY}`, "Content-Type": "application/json", "X-Title": "Nexora AI Tutor" },
    body: JSON.stringify({ model, messages, stream, temperature: 0.7, max_tokens: 1200 }),
  });
  if (!res.ok) throw serviceUnavailable(`AI gateway returned ${res.status}`);
  return res;
}

export async function sendTutorMessage(opts: { userId: string; conversationId?: string; message: string; mode: string; level: string; subject?: string; channel?: string; model?: string }) {
  assertAiConfigured();
  await checkUsageLimit(opts.userId);
  const conv = await ensureConversation(opts.userId, opts.conversationId, opts.mode, opts.level, opts.subject, opts.channel ?? "text");
  if (!opts.conversationId) conv.title = opts.message.slice(0, 60);
  await conv.save();
  await TutorMessage.create({ conversation: conv._id, user: opts.userId, role: "user", content: opts.message, mode: opts.mode, level: opts.level });
  const history = await buildContext(String(conv._id));
  const system = `Your name is Tessa. Speak conversationally and naturally. ${TUTOR_SYSTEM_PROMPTS[opts.mode] ?? TUTOR_SYSTEM_PROMPTS.general} ${LEVEL_INSTRUCTIONS[opts.level] ?? ""}${opts.subject ? ` Focus on ${opts.subject}.` : ""}`;
  const model = resolveTutorModel(opts.model);
  assertTutorModelAllowed(model);
  const res = await callOpenRouter([{ role: "system", content: system }, ...history], model, false);
  const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const reply = json.choices?.[0]?.message?.content ?? "";
  if (!reply) throw serviceUnavailable("The AI tutor returned an empty response");
  const saved = await TutorMessage.create({ conversation: conv._id, user: opts.userId, role: "assistant", content: reply, mode: opts.mode, level: opts.level, model });
  await recordEvent({ user: opts.userId as never, type: "tutor_message", subject: opts.subject });
  return { conversationId: String(conv._id), message: saved };
}

export async function synthesizeTutorSpeech(input: string, signal?: AbortSignal): Promise<Response> {
  assertAiConfigured();
  const res = await fetch("https://openrouter.ai/api/v1/audio/speech", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.OPENROUTER_API_KEY}`, "Content-Type": "application/json", "X-Title": "Nexora Tessa Tutor" },
    body: JSON.stringify({ model: env.OPENROUTER_TTS_MODEL, input, voice: env.OPENROUTER_TTS_VOICE, response_format: "mp3" }),
    signal,
  });
  if (!res.ok) throw serviceUnavailable(`OpenRouter speech service returned ${res.status}`);
  return new Response(res.body, { status: res.status, headers: res.headers });
}

export async function transcribeTutorAudio(audio: Buffer, contentType: string, signal?: AbortSignal): Promise<string> {
  assertAiConfigured();
  if (!audio.length || audio.length > 8 * 1024 * 1024) throw badRequest("Audio must be between 1 byte and 8 MB");
  const form = new FormData();
  form.append("model", "elevenlabs/scribe-v2");
  form.append("file", new Blob([new Uint8Array(audio)], { type: contentType }), "student-audio.webm");
  const res = await fetch("https://openrouter.ai/api/v1/audio/transcriptions", {
    method: "POST", headers: { Authorization: `Bearer ${env.OPENROUTER_API_KEY}`, "X-Title": "Nexora Tessa Tutor" },
    body: form, signal,
  });
  if (!res.ok) throw serviceUnavailable(`OpenRouter transcription service returned ${res.status}`);
  const json = await res.json() as { text?: string };
  if (!json.text?.trim()) throw badRequest("No speech was detected. Please try again.");
  return json.text.trim();
}
