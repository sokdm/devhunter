import env from "../config/env.js";
import { defaultModelForPlan, findTutorModel, type TutorProvider } from "@nexora/shared";

export type { TutorProvider };
import { serviceUnavailable } from "../utils/response.js";

/**
 * Provider layer for the AI tutor.
 *
 * Nexora is not tied to one vendor. A model id from the shared catalogue maps to
 * a provider, and if that provider's key is missing (or the call fails) the
 * layer falls back to any other configured provider. That way any single key —
 * OpenRouter, Gemini or OpenAI — is enough to keep the tutor working, and adding
 * a key in Render upgrades quality without a code change.
 *
 * Visual explanation never depends on which provider answered: diagrams, charts,
 * maths, images and animations are rendered by Nexora from validated JSON.
 */

export type ChatContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export type ChatContent = string | ChatContentPart[];

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: ChatContent;
}

/** Gemini takes plain text parts, so image URLs are described instead of sent. */
function geminiParts(content: ChatContent): { text: string }[] {
  if (typeof content === "string") return [{ text: content }];
  const texts = content.map((part) => (part.type === "text" ? part.text : "[image attached by the student]"));
  return [{ text: texts.join("\n\n") }];
}

export interface ChatOptions {
  model?: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  signal?: AbortSignal;
  /** JSON mode where the provider supports it (lessons are JSON documents). */
  json?: boolean;
}

export interface ChatResult {
  text: string;
  provider: TutorProvider;
  model: string;
  /** Providers that were tried and failed, for logs only. */
  attempts: { provider: TutorProvider; model: string; error: string }[];
}

export function configuredProviders(): TutorProvider[] {
  const providers: TutorProvider[] = [];
  if (env.OPENROUTER_API_KEY) providers.push("openrouter");
  if (env.GEMINI_API_KEY) providers.push("gemini");
  if (env.OPENAI_API_KEY) providers.push("openai");
  return providers;
}

export function providerForModel(modelId?: string): TutorProvider {
  const entry = findTutorModel(modelId);
  if (entry) return entry.provider;
  // Unknown ids are treated as OpenRouter-style ids, which is the historical
  // default, unless they are clearly Gemini/OpenAI names.
  if (modelId?.startsWith("gemini") || modelId?.startsWith("google/gemini")) return "gemini";
  if (modelId?.startsWith("gpt") || modelId?.startsWith("o1") || modelId?.startsWith("o3")) return "openai";
  return "openrouter";
}

/** OpenRouter lists Google models as `google/<model>`. */
export function toOpenRouterModel(model?: string): string {
  if (!model) return env.OPENROUTER_MODEL;
  if (model.startsWith("google/")) return model;
  return providerForModel(model) === "gemini" ? `google/${model}` : model;
}

function modelForProvider(provider: TutorProvider, preferred?: string): string {
  if (provider === "openrouter") {
    // OpenRouter serves Gemini under the same `google/...` id, so every Google
    // model runs on OPENROUTER_API_KEY alone — a separate GEMINI_API_KEY is not
    // needed for tutoring.
    return toOpenRouterModel(preferred ?? env.OPENROUTER_MODEL ?? defaultModelForPlan("plus").id);
  }
  if (preferred && providerForModel(preferred) === provider) return preferred;
  const fallback = defaultModelForPlan("plus");
  const candidate = [env.OPENROUTER_MODEL, fallback.id, `google/${env.GEMINI_MODEL}`]
    .filter(Boolean)
    .find((id) => providerForModel(id as string) === provider);
  if (candidate) return candidate;
  if (provider === "gemini") return env.GEMINI_MODEL;
  if (provider === "openai") return "gpt-4o-mini";
  return env.OPENROUTER_MODEL || fallback.id;
}

const PROVIDER_LABEL: Record<TutorProvider, string> = {
  openrouter: "OpenRouter",
  gemini: "Gemini",
  openai: "OpenAI",
};

function geminiUrl(model: string) {
  const id = model.replace(/^google\//, "");
  return `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(id)}:generateContent`;
}

async function callGemini(options: ChatOptions, model: string): Promise<string> {
  const system = options.messages
    .filter((message) => message.role === "system")
    .map((message) => (typeof message.content === "string" ? message.content : message.content.map((part) => (part.type === "text" ? part.text : "")).join("\n")))
    .join("\n\n");
  const contents = options.messages
    .filter((message) => message.role !== "system")
    .map((message) => ({ role: message.role === "assistant" ? "model" : "user", parts: geminiParts(message.content) }));
  const res = await fetch(geminiUrl(model), {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY ?? "" },
    body: JSON.stringify({
      contents,
      systemInstruction: system ? { parts: [{ text: system }] } : undefined,
      generationConfig: {
        temperature: options.temperature ?? 0.7,
        maxOutputTokens: options.maxTokens ?? 1200,
        responseMimeType: options.json ? "application/json" : "text/plain",
      },
    }),
    signal: options.signal,
  });
  const json = (await res.json().catch(() => ({}))) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
    error?: { message?: string };
  };
  if (!res.ok) throw new Error(json.error?.message ?? `Gemini returned ${res.status}`);
  const text = (json.candidates?.[0]?.content?.parts ?? []).map((part) => part.text ?? "").join("");
  if (!text.trim()) throw new Error("Gemini returned an empty response");
  return text;
}

async function callOpenAiCompatible(options: ChatOptions, model: string, provider: "openrouter" | "openai"): Promise<string> {
  const isOpenRouter = provider === "openrouter";
  const key = isOpenRouter ? env.OPENROUTER_API_KEY : env.OPENAI_API_KEY;
  const url = isOpenRouter ? "https://openrouter.ai/api/v1/chat/completions" : `${env.OPENAI_BASE_URL.replace(/\/$/, "")}/chat/completions`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key ?? ""}`,
      "Content-Type": "application/json",
      "X-Title": "Nexora AI Tutor",
    },
    body: JSON.stringify({
      model,
      messages: options.messages,
      temperature: options.temperature ?? 0.7,
      max_tokens: options.maxTokens ?? 1200,
      ...(options.json ? { response_format: { type: "json_object" } } : {}),
    }),
    signal: options.signal,
  });
  const json = (await res.json().catch(() => ({}))) as {
    choices?: { message?: { content?: string } }[];
    error?: { message?: string };
  };
  if (!res.ok) throw new Error(json.error?.message ?? `${PROVIDER_LABEL[provider]} returned ${res.status}`);
  const text = json.choices?.[0]?.message?.content ?? "";
  if (!text.trim()) throw new Error(`${PROVIDER_LABEL[provider]} returned an empty response`);
  return text;
}

/**
 * Runs a completion, trying the preferred provider first and then every other
 * configured provider. Throws only when no provider is configured or all fail.
 */
export async function completeChat(options: ChatOptions): Promise<ChatResult> {
  const preferred = providerForModel(options.model);
  const order: TutorProvider[] = [preferred, ...configuredProviders().filter((provider) => provider !== preferred)];
  const usable = order.filter((provider) => configuredProviders().includes(provider));
  if (!usable.length) {
    throw serviceUnavailable("AI tutoring is not configured yet. Add an OpenRouter, Gemini or OpenAI API key in the server environment.");
  }

  const attempts: ChatResult["attempts"] = [];
  for (const provider of usable) {
    const model = modelForProvider(provider, options.model);
    try {
      const text =
        provider === "gemini"
          ? await callGemini(options, model)
          : await callOpenAiCompatible(options, model, provider);
      return { text, provider, model, attempts };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      // A cancelled request must not be retried on another provider.
      if (options.signal?.aborted) throw error;
      attempts.push({ provider, model, error: message });
    }
  }
  throw serviceUnavailable(`The AI tutor is unavailable right now (${attempts.map((attempt) => `${PROVIDER_LABEL[attempt.provider]}: ${attempt.error}`).join("; ")}).`);
}

/* ---------------------------------------------------------------- streaming */

export interface StreamChatOptions extends ChatOptions {
  /** Filled with whoever actually answered (the preferred provider may fail). */
  meta?: { provider?: TutorProvider; model?: string };
}

/**
 * Streams text deltas from the preferred provider, falling back before the
 * first token if that provider fails. Once tokens have started the stream is
 * committed — restarting mid-answer would duplicate text in the transcript.
 */
export async function* streamChat(options: StreamChatOptions): AsyncGenerator<string, { provider: TutorProvider; model: string }, void> {
  const preferred = providerForModel(options.model);
  const available = configuredProviders();
  const order = [preferred, ...available.filter((provider) => provider !== preferred)].filter((provider) => available.includes(provider));
  if (!order.length) {
    throw serviceUnavailable("AI tutoring is not configured yet. Add an OpenRouter, Gemini or OpenAI API key in the server environment.");
  }

  let lastError: unknown;
  for (const provider of order) {
    const model = modelForProvider(provider, options.model);
    if (options.meta) { options.meta.provider = provider; options.meta.model = model; }
    let emitted = false;
    try {
      for await (const delta of streamFromProvider(provider, model, options)) {
        emitted = true;
        yield delta;
      }
      return { provider, model };
    } catch (error) {
      if (emitted || options.signal?.aborted) throw error;
      lastError = error;
    }
  }
  throw serviceUnavailable(`The AI tutor is unavailable right now (${lastError instanceof Error ? lastError.message : "all providers failed"}).`);
}

async function* streamFromProvider(provider: TutorProvider, model: string, options: StreamChatOptions): AsyncGenerator<string> {
  const isGemini = provider === "gemini";
  const url = isGemini
    ? `${geminiUrl(model)}?alt=sse`
    : provider === "openrouter"
      ? "https://openrouter.ai/api/v1/chat/completions"
      : `${env.OPENAI_BASE_URL.replace(/\/$/, "")}/chat/completions`;

  const system = options.messages.filter((message) => message.role === "system");
  const body = isGemini
    ? {
        contents: options.messages
          .filter((message) => message.role !== "system")
          .map((message) => ({ role: message.role === "assistant" ? "model" : "user", parts: geminiParts(message.content) })),
        systemInstruction: system.length
          ? { parts: [{ text: system.map((message) => (typeof message.content === "string" ? message.content : "")).join("\n\n") }] }
          : undefined,
        generationConfig: { temperature: options.temperature ?? 0.7, maxOutputTokens: options.maxTokens ?? 1200 },
      }
    : {
        model,
        messages: options.messages,
        stream: true,
        temperature: options.temperature ?? 0.7,
        max_tokens: options.maxTokens ?? 1200,
      };

  const res = await fetch(url, {
    method: "POST",
    headers: isGemini
      ? { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY ?? "" }
      : {
          Authorization: `Bearer ${provider === "openrouter" ? env.OPENROUTER_API_KEY : env.OPENAI_API_KEY}`,
          "Content-Type": "application/json",
          "X-Title": "Nexora AI Tutor",
        },
    body: JSON.stringify(body),
    signal: options.signal,
  });
  if (!res.ok || !res.body) throw new Error(`${PROVIDER_LABEL[provider]} returned ${res.status}`);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split("\n\n");
    buffer = events.pop() ?? "";
    for (const event of events) {
      const line = event.split("\n").find((part) => part.startsWith("data:"));
      if (!line) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === "[DONE]") continue;
      try {
        const chunk = JSON.parse(payload) as {
          choices?: { delta?: { content?: string } }[];
          candidates?: { content?: { parts?: { text?: string }[] } }[];
        };
        const text = isGemini
          ? (chunk.candidates?.[0]?.content?.parts ?? []).map((part) => part.text ?? "").join("")
          : chunk.choices?.[0]?.delta?.content ?? "";
        if (text) yield text;
      } catch {
        /* provider metadata or a partial frame; ignore */
      }
    }
  }
}

/* ------------------------------------------------------------- image models */

export interface GeneratedImage {
  /** `data:image/png;base64,...` ready for upload or inline display. */
  dataUrl: string;
  mimeType: string;
  model: string;
}

/**
 * Draws an original picture with a Gemini image model (Nano Banana / Gemini
 * Flash Image). Only the platform calls this — a model is never allowed to
 * invent a URL, so the picture is generated here, stored through the media
 * service and then attached to the lesson.
 *
 * Two routes, cheapest first:
 *  1. OpenRouter chat completions with `modalities: ["image","text"]`, which
 *     works on OPENROUTER_API_KEY alone (the key the tutor already uses).
 *  2. Direct Gemini `generateContent` when GEMINI_API_KEY is present.
 *
 * Throws a descriptive error when no image model is configured; callers treat
 * that as "keep the built-in diagram".
 */
export interface ImageOptions {
  /** Model id; `google/...` for OpenRouter, bare id for the Gemini API. */
  model?: string;
  /** Optional crop hint, e.g. "4:3". Ignored by the direct Gemini route. */
  aspectRatio?: string;
  signal?: AbortSignal;
}

export async function generateImage(prompt: string, options: ImageOptions = {}): Promise<GeneratedImage> {
  const model = (options.model || env.GEMINI_IMAGE_MODEL || "").trim();
  if (!model) throw serviceUnavailable("Image generation is switched off (GEMINI_IMAGE_MODEL is empty).");
  if (!env.OPENROUTER_API_KEY && !env.GEMINI_API_KEY) {
    throw serviceUnavailable("Image generation needs OPENROUTER_API_KEY (or GEMINI_API_KEY) in the API environment.");
  }

  const failures: string[] = [];

  if (env.OPENROUTER_API_KEY) {
    try {
      return await generateImageViaOpenRouter(prompt, model, options);
    } catch (error) {
      if (options.signal?.aborted) throw error;
      failures.push(error instanceof Error ? error.message : "OpenRouter image error");
      console.warn("[image] OpenRouter failed:", error instanceof Error ? error.message : error);
    }
  }

  if (env.GEMINI_API_KEY) {
    try {
      return await generateImageViaGemini(prompt, model, options.signal);
    } catch (error) {
      if (options.signal?.aborted) throw error;
      failures.push(error instanceof Error ? error.message : "Gemini image error");
    }
  }

  throw serviceUnavailable(`Image generation failed (${failures.join("; ")}).`);
}

/** `google/<id>` for OpenRouter, bare `<id>` for the Gemini API. */
function imageModelFor(provider: "openrouter" | "gemini", model: string): string {
  const bare = model.replace(/^google\//, "");
  return provider === "openrouter" ? `google/${bare}` : bare;
}

async function generateImageViaOpenRouter(prompt: string, model: string, options: ImageOptions): Promise<GeneratedImage> {
  const target = imageModelFor("openrouter", model);
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
      "X-Title": "Nexora Lesson Illustration",
    },
    body: JSON.stringify({
      model: target,
      messages: [{ role: "user", content: prompt }],
      modalities: ["image", "text"],
      ...(options.aspectRatio ? { image_config: { aspect_ratio: options.aspectRatio } } : {}),
    }),
    signal: options.signal,
  });
  const json = (await res.json().catch(() => ({}))) as {
    choices?: {
      message?: {
        images?: { image_url?: { url?: string }; imageUrl?: { url?: string } }[];
        content?: string | { type?: string; image_url?: { url?: string } }[];
      };
    }[];
    error?: { message?: string };
  };
  if (!res.ok) throw new Error(json.error?.message ?? `OpenRouter returned ${res.status}`);

  const message = json.choices?.[0]?.message;
  const dataUrls: string[] = [];
  for (const image of message?.images ?? []) {
    const url = image.image_url?.url ?? image.imageUrl?.url;
    if (url?.startsWith("data:image/")) dataUrls.push(url);
  }
  if (!dataUrls.length && Array.isArray(message?.content)) {
    for (const part of message.content) {
      if (part.image_url?.url?.startsWith("data:image/")) dataUrls.push(part.image_url.url);
    }
  }
  if (!dataUrls.length) throw new Error("OpenRouter returned no image (the model may have refused the prompt)");
  const dataUrl = dataUrls[0];
  const mimeType = /^data:([^;]+)/.exec(dataUrl)?.[1]?.toLowerCase() ?? "image/png";
  return { dataUrl, mimeType, model: target };
}

async function generateImageViaGemini(prompt: string, model: string, signal?: AbortSignal): Promise<GeneratedImage> {
  const target = imageModelFor("gemini", model);
  const res = await fetch(geminiUrl(target), {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY ?? "" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { responseModalities: ["IMAGE"], temperature: 0.6 },
    }),
    signal,
  });
  const json = (await res.json().catch(() => ({}))) as {
    candidates?: { content?: { parts?: { inlineData?: { mimeType?: string; data?: string }; inline_data?: { mime_type?: string; data?: string } }[] } }[];
    error?: { message?: string };
  };
  if (!res.ok) throw new Error(json.error?.message ?? `Gemini image model returned ${res.status}`);

  const parts = json.candidates?.[0]?.content?.parts ?? [];
  const imagePart = parts.map((part) => part.inlineData ?? part.inline_data).find((data) => data?.data);
  if (!imagePart?.data) throw new Error("Gemini image model returned no image");
  const mimeType = (("mimeType" in imagePart ? imagePart.mimeType : undefined) ?? ("mime_type" in imagePart ? imagePart.mime_type : undefined) ?? "image/png").toLowerCase();
  return { dataUrl: `data:${mimeType};base64,${imagePart.data}`, mimeType, model: target };
}
