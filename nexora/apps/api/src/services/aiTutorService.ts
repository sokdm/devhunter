import env from "../config/env.js";
import { normalizePlan, planEntitlements, modelPolicyForPlan, resolveTutorModelForPlan } from "@nexora/shared";
import { completeChat, configuredProviders } from "./aiProvider.js";
import { TutorConversation, TutorMessage } from "../models/Tutor.js";
import { recordEvent } from "../models/Progress.js";
import { badRequest, forbidden, serviceUnavailable } from "../utils/response.js";
import { consumeDailyAllowance, effectiveDailyAiLimit, getUserPlan, getUsageSnapshot, modelSelectionDenial } from "./entitlementService.js";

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
  if (!configuredProviders().length) {
    throw serviceUnavailable("AI tutoring is not configured yet. Add an OpenRouter, Gemini or OpenAI API key in the server environment.");
  }
}
export async function checkUsageLimit(userId: string) {
  // Plan-aware, atomic. Free keeps the legacy env allowance; paid plans use
  // their configured limits and are enforced here — never only in the browser.
  await consumeDailyAllowance(userId, "aiMessages");
  const plan = await getUserPlan(userId);
  const usage = await getUsageSnapshot(userId, plan);
  return { count: usage.aiMessages, limit: effectiveDailyAiLimit(plan), plan };
}
export async function getUsage(userId: string) {
  const plan = await getUserPlan(userId);
  const usage = await getUsageSnapshot(userId, plan);
  const limit = effectiveDailyAiLimit(plan);
  const reset = new Date();
  reset.setUTCHours(24, 0, 0, 0);
  return {
    used: usage.aiMessages,
    limit,
    remaining: Math.max(0, limit - usage.aiMessages),
    plan,
    planName: planEntitlements(plan).name,
    visualLessons: { used: usage.visualLessons, limit: planEntitlements(plan).dailyVisualLessons },
    quizSubmissions: { used: usage.quizSubmissions, limit: planEntitlements(plan).dailyQuizSubmissions },
    resetAt: reset.toISOString(),
  };
}

/**
 * Models the caller's plan may be assigned or choose. The catalogue lives in
 * `@nexora/shared`, which is also what the browser renders, so the two can never
 * disagree. Free gets an assigned default and no picker.
 */
export async function listModels(plan: unknown): Promise<{
  models: (ReturnType<typeof modelPolicyForPlan>["models"][number] & { available: boolean })[];
  source: "configured" | "unconfigured";
  selection: boolean;
  defaultModel: string;
  reasoning: { perWindow: number; resetHours: number };
  /** Model that draws a lesson illustration, or null when the plan has none. */
  imageModel: { id: string; name: string } | null;
  providers: string[];
}> {
  const policy = modelPolicyForPlan(plan);
  const providers = configuredProviders();
  return {
    models: policy.models.map((model) => ({
      ...model,
      available: providers.includes(model.provider as never),
      isDefault: model.id === policy.defaultModel,
    })),
    source: providers.length ? "configured" : "unconfigured",
    selection: policy.selection,
    defaultModel: policy.defaultModel,
    reasoning: policy.reasoning,
    imageModel: policy.imageModel,
    providers,
  };
}

/** Plan-aware model resolution — never throws for a stale preference. */
export function resolveTutorModel(plan: unknown, requested?: string): { model: string; honoured: boolean; note?: string } {
  return resolveTutorModelForPlan(plan, requested);
}

/**
 * Guard for callers that already hold an id: it may only be used when the plan
 * allows it. Routes prefer `resolveTutorModel`, which falls back instead.
 */
export function assertTutorModelAllowed(plan: unknown, model: string): void {
  const allowed = planEntitlements(plan);
  if (!allowed.features.manual_model_selection && resolveTutorModelForPlan(plan, model).model !== model) {
    throw forbidden(`The ${allowed.name} plan uses an assigned AI model. Upgrade to Go to choose one.`);
  }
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

export async function sendTutorMessage(opts: { userId: string; conversationId?: string; message: string; mode: string; level: string; subject?: string; channel?: string; model?: string }) {
  assertAiConfigured();
  await checkUsageLimit(opts.userId);
  const conv = await ensureConversation(opts.userId, opts.conversationId, opts.mode, opts.level, opts.subject, opts.channel ?? "text");
  if (!opts.conversationId) conv.title = opts.message.slice(0, 60);
  await conv.save();
  await TutorMessage.create({ conversation: conv._id, user: opts.userId, role: "user", content: opts.message, mode: opts.mode, level: opts.level });
  const history = await buildContext(String(conv._id));
  const system = `Your name is Tessa. Speak conversationally and naturally. ${TUTOR_SYSTEM_PROMPTS[opts.mode] ?? TUTOR_SYSTEM_PROMPTS.general} ${LEVEL_INSTRUCTIONS[opts.level] ?? ""}${opts.subject ? ` Focus on ${opts.subject}.` : ""}`;
  const plan = await getUserPlan(opts.userId);
  const { model } = resolveTutorModelForPlan(plan, opts.model);
  const completion = await completeChat({
    model,
    messages: [{ role: "system", content: system }, ...history],
    temperature: 0.7,
    maxTokens: 1200,
  });
  const reply = completion.text;
  if (!reply) throw serviceUnavailable("The AI tutor returned an empty response");
  const saved = await TutorMessage.create({ conversation: conv._id, user: opts.userId, role: "assistant", content: reply, mode: opts.mode, level: opts.level, model });
  await recordEvent({ user: opts.userId as never, type: "tutor_message", subject: opts.subject });
  return { conversationId: String(conv._id), message: saved };
}

/**
 * Tessa's voice.
 *
 * OpenRouter's `/audio/speech` endpoint is the primary path: it speaks with the
 * ElevenLabs `eleven-v3` model and bills against OPENROUTER_API_KEY, so one AI
 * key is enough. A direct ElevenLabs key (if the operator added one) is the
 * fallback, and if both are unavailable the route reports it so the browser can
 * use its own voice instead of leaving a silent call.
 */
export async function synthesizeTutorSpeech(input: string, signal?: AbortSignal): Promise<Response> {
  const text = input.trim();
  if (!text) throw badRequest("Text is required");

  const failures: string[] = [];

  if (env.OPENROUTER_API_KEY) {
    try {
      const res = await fetch("https://openrouter.ai/api/v1/audio/speech", {
        method: "POST",
        headers: { Authorization: `Bearer ${env.OPENROUTER_API_KEY}`, "Content-Type": "application/json", "X-Title": "Nexora Tessa Tutor", Accept: "audio/mpeg" },
        body: JSON.stringify({
          model: env.OPENROUTER_TTS_MODEL,
          input: text,
          voice: env.OPENROUTER_TTS_VOICE,
          response_format: "mp3",
        }),
        signal,
      });
      if (res.ok && res.body) {
        return new Response(res.body, { status: 200, headers: { "content-type": res.headers.get("content-type") ?? "audio/mpeg" } });
      }
      failures.push(`OpenRouter ${res.status}`);
      console.warn(`[speech] OpenRouter audio returned ${res.status}, falling back`);
    } catch (error) {
      if (signal?.aborted) throw error;
      failures.push(error instanceof Error ? error.message : "OpenRouter error");
      console.warn("[speech] OpenRouter audio failed, falling back:", error instanceof Error ? error.message : error);
    }
  }

  if (env.ELEVENLABS_API_KEY) {
    try {
      const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(env.ELEVENLABS_VOICE_ID)}?output_format=mp3_44100_128`, {
        method: "POST",
        headers: { "xi-api-key": env.ELEVENLABS_API_KEY, "Content-Type": "application/json", Accept: "audio/mpeg" },
        body: JSON.stringify({
          text,
          model_id: env.ELEVENLABS_MODEL,
          voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.15, use_speaker_boost: true },
        }),
        signal,
      });
      if (res.ok && res.body) {
        return new Response(res.body, { status: 200, headers: { "content-type": res.headers.get("content-type") ?? "audio/mpeg" } });
      }
      failures.push(`ElevenLabs ${res.status}`);
      console.warn(`[speech] ElevenLabs returned ${res.status}`);
    } catch (error) {
      if (signal?.aborted) throw error;
      failures.push(error instanceof Error ? error.message : "ElevenLabs error");
      console.warn("[speech] ElevenLabs failed:", error instanceof Error ? error.message : error);
    }
  }

  if (!env.OPENROUTER_API_KEY && !env.ELEVENLABS_API_KEY) {
    throw serviceUnavailable("No speech provider is configured. Add OPENROUTER_API_KEY (Tessa speaks through OpenRouter) in the server environment.");
  }
  throw serviceUnavailable(`Speech synthesis is unavailable right now (${failures.join("; ")}). The device voice will be used instead.`);
}

/**
 * Speech-to-text for voice mode. OpenRouter's transcription endpoint is tried
 * first, then Gemini (which accepts inline audio). Only when both are missing
 * does the client need its own recogniser.
 */
export async function transcribeTutorAudio(audio: Buffer, contentType: string, signal?: AbortSignal): Promise<string> {
  if (!audio.length || audio.length > 8 * 1024 * 1024) throw badRequest("Audio must be between 1 byte and 8 MB");

  if (env.OPENROUTER_API_KEY) {
    try {
      const form = new FormData();
      form.append("model", "elevenlabs/scribe-v2");
      form.append("file", new Blob([new Uint8Array(audio)], { type: contentType }), "student-audio.webm");
      const res = await fetch("https://openrouter.ai/api/v1/audio/transcriptions", {
        method: "POST",
        headers: { Authorization: `Bearer ${env.OPENROUTER_API_KEY}`, "X-Title": "Nexora Tessa Tutor" },
        body: form,
        signal,
      });
      if (res.ok) {
        const json = (await res.json()) as { text?: string };
        if (json.text?.trim()) return json.text.trim();
      } else {
        console.warn(`[transcribe] OpenRouter returned ${res.status}, falling back`);
      }
    } catch (error) {
      if (signal?.aborted) throw error;
      console.warn("[transcribe] OpenRouter failed, falling back:", error instanceof Error ? error.message : error);
    }
  }

  if (env.GEMINI_API_KEY) {
    const res = await fetch(geminiTranscribeUrl(env.GEMINI_MODEL), {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
      body: JSON.stringify({
        contents: [{
          role: "user",
          parts: [
            { text: "Transcribe this student's speech exactly as spoken. Reply with the transcript only, no commentary." },
            { inline_data: { mime_type: contentType, data: audio.toString("base64") } },
          ],
        }],
        generationConfig: { temperature: 0, maxOutputTokens: 400 },
      }),
      signal,
    });
    const json = (await res.json().catch(() => ({}))) as { candidates?: { content?: { parts?: { text?: string }[] } }[]; error?: { message?: string } };
    if (!res.ok) throw serviceUnavailable(`Transcription is unavailable (Gemini returned ${res.status}).`);
    const text = (json.candidates?.[0]?.content?.parts ?? []).map((part) => part.text ?? "").join("").trim();
    if (text) return text;
  }

  throw serviceUnavailable("No speech-to-text provider is configured. Add ELEVENLABS_API_KEY, an OpenRouter key or GEMINI_API_KEY in the server environment.");
}

function geminiTranscribeUrl(model: string) {
  const id = model.replace(/^google\//, "");
  return `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(id)}:generateContent`;
}
