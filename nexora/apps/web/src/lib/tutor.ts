import type { ClientLesson, QuizGrade } from "@nexora/shared";

import { CLIENT_API_BASE, fetchWithSession } from "./api-base";

// Same-origin proxy: the upstream API is resolved at runtime on the server.
export const TUTOR_API = CLIENT_API_BASE;

/**
 * Older lessons could be stored before structured-output recovery existed, so
 * their text may still be the model's raw JSON. Students must never see that.
 */
export function humanizeJsonText(text: string): string {
  const trimmed = (text ?? "").trim();
  if (!trimmed.startsWith("{")) return text;
  try {
    const parsed = JSON.parse(trimmed) as {
      title?: string;
      intro?: string;
      blocks?: { type?: string; text?: string; title?: string; points?: string[]; prompt?: string; questions?: { prompt?: string }[] }[];
      followUps?: string[];
    };
    const parts: string[] = [];
    const push = (value?: string) => {
      if (value && value.trim()) parts.push(value.trim());
    };
    push(parsed.title);
    push(parsed.intro);
    for (const block of Array.isArray(parsed.blocks) ? parsed.blocks : []) {
      push(block?.text ?? block?.title);
      for (const point of Array.isArray(block?.points) ? block.points : []) push(`• ${point}`);
      push(block?.prompt);
      for (const question of Array.isArray(block?.questions) ? block.questions : []) push(question?.prompt);
    }
    for (const followUp of Array.isArray(parsed.followUps) ? parsed.followUps : []) push(followUp);
    return parts.join("\n\n").trim() || "This answer was saved without formatting. Ask Tessa to explain it again.";
  } catch {
    return "This answer was saved without formatting. Ask Tessa to explain it again.";
  }
}

/** Replaces JSON-looking lesson text with readable prose before rendering. */
export function sanitizeLessonForDisplay(lesson: ClientLesson): ClientLesson {
  const blocks = lesson.blocks.map((block) => {
    if (block.type !== "paragraph" && block.type !== "text") return block;
    const text = (block as { text?: string }).text;
    if (typeof text !== "string" || !text.trim().startsWith("{")) return block;
    return { ...block, text: humanizeJsonText(text) } as typeof block;
  });
  return { ...lesson, blocks, plainText: humanizeJsonText(lesson.plainText) };
}

export class TutorApiError extends Error {
  constructor(public status: number, message: string, public details?: Record<string, string[] | string>) {
    super(message);
  }
}

/**
 * Keeps the API's field-level validation details in the message, so a problem
 * reads "Validation failed: model: Invalid model id" instead of a blank
 * "Validation failed" the student cannot act on.
 */
function apiErrorMessage(status: number, error?: { message?: string; details?: Record<string, string[] | string> }, fallback?: string): string {
  const message = error?.message ?? fallback ?? `Request failed (${status})`;
  if (!error?.details) return message;
  const detail = Object.entries(error.details)
    .map(([field, issues]) => `${field}: ${Array.isArray(issues) ? issues.join(", ") : String(issues)}`)
    .join("; ");
  return detail ? `${message}: ${detail}` : message;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetchWithSession(`${TUTOR_API}${path}`, {
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    ...init,
  });
  const json = (await res.json().catch(() => ({}))) as { success?: boolean; data?: T; error?: { message?: string; details?: Record<string, string[] | string> } };
  if (!res.ok || json.success === false) {
    throw new TutorApiError(res.status, apiErrorMessage(res.status, json.error), json.error?.details);
  }
  return json.data as T;
}

export interface TutorUsage {
  used: number;
  limit: number;
  remaining: number;
  plan?: string;
  planName?: string;
  resetAt?: string;
  visualLessons?: { used: number; limit: number };
  quizSubmissions?: { used: number; limit: number };
}

export interface EntitlementResponse {
  plan: "free" | "go" | "pro" | "plus";
  name: string;
  rank: number;
  features: Record<string, boolean>;
  quizTypes: string[];
  limits: {
    dailyAiMessages: number;
    dailyVisualLessons: number;
    dailyQuizSubmissions: number;
    maxBlocksPerLesson: number;
    maxUploadMb: number;
    historyDays: number;
  };
  usage: { aiMessages: number; visualLessons: number; quizSubmissions: number };
  remaining: { aiMessages: number; visualLessons: number; quizSubmissions: number };
  resetAt: string;
  catalogue: {
    id: string;
    name: string;
    rank: number;
    tagline: string;
    limits: Record<string, number>;
    features: Record<string, boolean>;
    quizTypes: string[];
  }[];
}

export interface ConversationSummary {
  id: string;
  title: string;
  mode: string;
  level?: string;
  subject?: string;
  updatedAt?: string;
}

export interface ChatMessageRecord {
  id: string;
  role: "user" | "assistant";
  content: string;
  lessonId?: string;
  createdAt?: string;
  mode?: string;
  level?: string;
}

export interface LessonResponse {
  conversationId: string;
  messageId: string;
  lessonId: string;
  lesson: ClientLesson;
  degraded: boolean;
  validationError?: string;
  model?: string;
  plan?: string;
}

export interface LessonDetail {
  lesson: ClientLesson;
  meta: {
    id: string;
    conversationId: string;
    bookmarked: boolean;
    completed: boolean;
    completedBlocks: number[];
    quizScore: number | null;
    degraded: boolean;
    createdAt?: string;
    plan: string;
    entitlements: { name: string; features: Record<string, boolean>; dailyVisualLessons: number };
  };
  attempts: { id: string; quizTitle: string; percentage: number; correctCount: number; total: number; passed: boolean; attempt: number; createdAt?: string }[];
}

export interface HistoryResponse {
  plan: string;
  historyDays: number;
  items: {
    id: string;
    title: string;
    subject?: string;
    level?: string;
    createdAt?: string;
    bookmarked: boolean;
    completed: boolean;
    quizScore: number | null;
    blockCount: number;
    conversationId: string;
    attempts: number;
    bestScore: number | null;
  }[];
}

export interface QuizSubmissionResponse {
  attemptId: string;
  attempt: number;
  grade: QuizGrade;
  xpAwarded: number;
  bestScore: number;
  completed: boolean;
}

export interface UploadResponse {
  id: string;
  name: string;
  kind: "image" | "text";
  mime: string;
  size: number;
  preview?: string;
  maxMb: number;
}

export interface LessonRequest {
  conversationId?: string;
  message: string;
  mode: string;
  level: string;
  subject?: string;
  depth?: "quick" | "standard" | "deep";
  practiceMode?: boolean;
  model?: string;
  attachmentIds?: string[];
}

export const tutorApi = {
  entitlements: () => request<EntitlementResponse>("/tutor/entitlements"),
  usage: () => request<TutorUsage>("/tutor/usage"),
  models: () => request<{
    models: { id: string; name: string; provider: string; summary?: string; premium: boolean; reasoning: boolean; images?: boolean; isDefault: boolean; available: boolean }[];
    source: string;
    selection: boolean;
    defaultModel: string;
    reasoning: { perWindow: number; resetHours: number };
    imageModel?: { id: string; name: string } | null;
    providers: string[];
  }>("/tutor/models"),
  conversations: () => request<ConversationSummary[]>("/tutor/conversations"),
  messages: (id: string) => request<{ conversation: ConversationSummary; messages: ChatMessageRecord[]; hasMore: boolean }>(`/tutor/conversations/${id}/messages`),
  renameConversation: (id: string, title: string) => request<{ id: string; title: string }>(`/tutor/conversations/${id}`, { method: "PATCH", body: JSON.stringify({ title }) }),
  deleteConversation: (id: string) => request<{ deleted: boolean }>(`/tutor/conversations/${id}`, { method: "DELETE" }),
  lesson: (id: string) => request<LessonDetail>(`/tutor/lessons/${id}`),
  history: (params: { limit?: number; bookmarked?: boolean } = {}) => {
    const search = new URLSearchParams();
    if (params.limit) search.set("limit", String(params.limit));
    if (params.bookmarked) search.set("bookmarked", "true");
    const query = search.toString();
    return request<HistoryResponse>(`/tutor/history${query ? `?${query}` : ""}`);
  },
  submitQuiz: (lessonId: string, body: { quizTitle?: string; answers: Record<string, unknown> }) =>
    request<QuizSubmissionResponse>(`/tutor/lessons/${lessonId}/quiz`, { method: "POST", body: JSON.stringify(body) }),
  progress: (lessonId: string, body: { blockIndex?: number; completed?: boolean; bookmarked?: boolean }) =>
    request<{ id: string; completed: boolean; completedBlocks: number[]; bookmarked: boolean }>(`/tutor/lessons/${lessonId}/progress`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  deleteLesson: (id: string) => request<{ deleted: boolean }>(`/tutor/lessons/${id}`, { method: "DELETE" }),
  upload: async (file: File) => {
    const res = await fetchWithSession(`${TUTOR_API}/tutor/uploads`, {
      method: "POST",
      credentials: "include",
      headers: {
        // A neutral body type keeps the API's JSON parser out of the way; the
        // real mime type travels in a header and is validated server-side.
        "Content-Type": "application/octet-stream",
        "X-File-Type": file.type || "application/octet-stream",
        "X-File-Name": encodeURIComponent(file.name),
      },
      body: file,
    });
    const json = (await res.json().catch(() => ({}))) as { success?: boolean; data?: UploadResponse; error?: { message?: string } };
    if (!res.ok || !json.data) throw new TutorApiError(res.status, json.error?.message ?? "Upload failed");
    return json.data;
  },
};

/** Decodes the file name header safely (the API stores it as sent). */
export function decodeFileName(name: string) {
  try { return decodeURIComponent(name); } catch { return name; }
}

async function consumeSse(
  response: Response,
  onEvent: (payload: Record<string, unknown>) => void,
): Promise<void> {
  const reader = response.body?.getReader();
  if (!reader) throw new TutorApiError(500, "The response stream was empty.");
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split("\n\n");
    buffer = parts.pop() ?? "";
    for (const part of parts) {
      const line = part.split("\n").find((entry) => entry.startsWith("data:"));
      if (!line) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === "[DONE]") continue;
      try {
        onEvent(JSON.parse(payload) as Record<string, unknown>);
      } catch {
        /* ignore malformed provider frames */
      }
    }
  }
}

export type LessonStage = "planning" | "drafting" | "validating";

/** Streams a structured lesson. Rejects with a friendly message on failure. */
export async function streamLesson(
  body: LessonRequest,
  handlers: {
    onStage?: (stage: LessonStage, message: string) => void;
    onLesson: (payload: LessonResponse) => void;
    signal?: AbortSignal;
  },
): Promise<void> {
  const res = await fetchWithSession(`${TUTOR_API}/tutor/lessons/stream`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
    body: JSON.stringify(body),
    signal: handlers.signal,
  });
  if (!res.ok) {
    const json = (await res.json().catch(() => ({}))) as { error?: { message?: string; details?: Record<string, string[] | string> } };
    throw new TutorApiError(res.status, apiErrorMessage(res.status, json.error, `The learning engine is unavailable (${res.status}).`), json.error?.details);
  }
  let lesson: LessonResponse | null = null;
  let error: string | null = null;
  await consumeSse(res, (payload) => {
    if (payload.type === "stage" && typeof payload.stage === "string") {
      handlers.onStage?.(payload.stage as LessonStage, String(payload.message ?? ""));
    } else if (payload.type === "lesson") {
      lesson = payload as unknown as LessonResponse;
      handlers.onLesson(lesson);
    } else if (payload.type === "error") {
      error = String(payload.message ?? "The learning engine could not build that lesson.");
    }
  });
  if (error) throw new TutorApiError(502, error);
  if (!lesson) throw new TutorApiError(502, "The learning engine returned no lesson.");
}

/** Plain conversational streaming (used for voice turns and quick chat). */
export async function streamChat(
  body: LessonRequest & { channel?: "text" | "voice" },
  handlers: {
    onText: (text: string) => void;
    onDone: (payload: { conversationId?: string; messageId?: string; xpAwarded?: number }) => void;
    signal?: AbortSignal;
  },
): Promise<void> {
  const res = await fetchWithSession(`${TUTOR_API}/tutor/messages/stream`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
    body: JSON.stringify(body),
    signal: handlers.signal,
  });
  if (!res.ok) {
    const json = (await res.json().catch(() => ({}))) as { error?: { message?: string; details?: Record<string, string[] | string> } };
    throw new TutorApiError(res.status, apiErrorMessage(res.status, json.error, `The AI tutor is unavailable (${res.status}).`), json.error?.details);
  }
  await consumeSse(res, (payload) => {
    if (typeof payload.text === "string") handlers.onText(payload.text);
    if (payload.done) handlers.onDone(payload as { conversationId?: string; messageId?: string; xpAwarded?: number });
  });
}

export async function transcribeAudio(blob: Blob): Promise<string> {
  const res = await fetchWithSession(`${TUTOR_API}/tutor/transcribe`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": blob.type || "audio/webm" },
    body: blob,
  });
  const json = (await res.json().catch(() => ({}))) as { data?: { text?: string }; error?: { message?: string } };
  if (!res.ok || !json.data?.text) throw new TutorApiError(res.status, json.error?.message ?? "Speech could not be transcribed.");
  return json.data.text;
}

export async function fetchSpeech(text: string): Promise<Blob> {
  const res = await fetchWithSession(`${TUTOR_API}/tutor/speech`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: text.slice(0, 900) }),
  });
  if (!res.ok) throw new TutorApiError(res.status, "Speech could not be generated.");
  return res.blob();
}
