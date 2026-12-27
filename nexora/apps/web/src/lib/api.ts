import { CLIENT_API_BASE, fetchWithSession } from "./api-base";

// Same-origin proxy: the upstream API is resolved at runtime on the server.
const API_URL = CLIENT_API_BASE;

export class ApiRequestError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: Record<string, string[] | string>) {
    super(message);
  }
}

/** "Validation failed: subject: Subject needs at least 2 characters" */
function fieldDetail(details: unknown): string {
  if (!details || typeof details !== "object") return "";
  return Object.entries(details as Record<string, unknown>)
    .map(([field, issues]) => `${field}: ${Array.isArray(issues) ? issues.join(", ") : String(issues)}`)
    .join("; ");
}

/**
 * Turns any failed request into a message that tells the student what is
 * actually wrong (signed out, API not configured, API unreachable, server
 * error) instead of blaming their session for every failure.
 */
export function describeRequestFailure(error: unknown, fallback: string): string {
  if (error instanceof ApiRequestError) {
    if (error.code === "API_NOT_CONFIGURED" || error.code === "API_UNREACHABLE") return "Nexora is temporarily unavailable. Please try again shortly.";
    if (error.status === 401) return "Please sign in to continue.";
    if (error.status === 403) return error.message || "You do not have access to this yet.";
    if (error.status === 429) return error.message || "You have reached your limit for now. Try again later.";
    if (error.status >= 500) return "Nexora is having trouble right now. Please try again in a moment.";
    return error.message || fallback;
  }
  if (error instanceof TypeError) return "We could not reach Nexora. Check your connection and try again.";
  return fallback;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetchWithSession(`${API_URL}${path}`, {
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    ...init,
  });
  const json = (await res.json().catch(() => ({}))) as {
    success?: boolean;
    data?: T;
    error?: { code?: string; message?: string; details?: Record<string, string[] | string> };
  };
  if (!res.ok || json.success === false) {
    const message = json.error?.message ?? `Request failed (${res.status})`;
    const detail = fieldDetail(json.error?.details);
    throw new ApiRequestError(
      res.status,
      json.error?.code ?? "REQUEST_FAILED",
      detail ? `${message}: ${detail}` : message,
      json.error?.details,
    );
  }
  return json.data as T;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) => request<T>(path, { method: "POST", body: JSON.stringify(body ?? {}) }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: "PATCH", body: JSON.stringify(body ?? {}) }),
};

export interface SessionUser {
  id: string; username: string; displayName: string; email?: string; role: string;
  emailVerified: boolean; verified?: boolean; verifiedAt?: string | null; plan?: string; onboardingCompleted: boolean; totalXp: number; level: number; levelName: string;
  currentStreak: number; country?: string; preferredLanguage?: string; avatarUrl?: string;
  subjectsOfInterest?: string[]; learningGoals?: string[]; educationLevel?: string;
}

export const mediaApi = {
  status: () => api.get<{ configured: boolean }>("/media/status"),
  uploadImage: (image: string, folder: "avatars" | "groups" | "lessons" = "avatars") =>
    api.post<{ url: string; publicId: string }>("/media/image", { image, folder }),
  uploadAvatar: (image: string) => api.post<{ url: string; user: SessionUser }>("/media/avatar", { image }),
  uploadFile: (dataUrl: string) => api.post<{ url: string; publicId: string }>("/media/file", { dataUrl }),
};

/**
 * Session lookups are shared across the whole page. The shell, the public
 * header and several pages each ask for the current user; without this they
 * fire three identical `/auth/me` round-trips on every navigation, which is
 * most of the "the site feels slow" latency.
 */
const SESSION_TTL_MS = 20_000;
let sessionRequest: Promise<{ user: SessionUser }> | null = null;
let sessionFetchedAt = 0;

export function invalidateSession(): void {
  sessionRequest = null;
  sessionFetchedAt = 0;
}

/**
 * Accounts created before XP/streak tracking existed come back without those
 * fields, and the sidebar is rendered on every page — one missing number used to
 * blank the whole app ("This page could not finish loading"). Every numeric
 * session field is coerced once, here, so callers can render safely.
 */
export function withSessionDefaults(user: SessionUser): SessionUser {
  const number = (value: unknown, fallback: number) => (typeof value === "number" && Number.isFinite(value) ? value : Number(value) || fallback);
  return {
    ...user,
    totalXp: number(user.totalXp, 0),
    currentStreak: number(user.currentStreak, 0),
    level: number(user.level, 1) || 1,
    levelName: user.levelName || "Explorer",
  };
}

function currentSession(): Promise<{ user: SessionUser }> {
  const fresh = sessionRequest && Date.now() - sessionFetchedAt < SESSION_TTL_MS;
  if (fresh) return sessionRequest as Promise<{ user: SessionUser }>;
  sessionFetchedAt = Date.now();
  sessionRequest = api.get<{ user: SessionUser }>("/auth/me")
    .then((result) => ({ ...result, user: withSessionDefaults(result.user) }))
    .catch((error) => {
      invalidateSession();
      throw error;
    });
  return sessionRequest;
}

export const authApi = {
  register: (body: unknown) => api.post<{ user: SessionUser; emailVerificationSent: boolean }>("/auth/register", body)
    .then((result) => ({ ...result, user: withSessionDefaults(result.user) }))
    .finally(invalidateSession),
  login: (body: unknown) => api.post<{ user: SessionUser; dailyReward?: { dayKey: string; xpAwarded: number } }>("/auth/login", body)
    .then((result) => ({ ...result, user: withSessionDefaults(result.user) }))
    .finally(invalidateSession),
  logout: () => api.post<{ loggedOut: boolean }>("/auth/logout").finally(invalidateSession),
  me: currentSession,
  refresh: () => api.post<{ user: SessionUser }>("/auth/refresh").then((result) => ({ ...result, user: withSessionDefaults(result.user) })).finally(invalidateSession),
  verifyEmail: (token: string) => api.post<{ verified: boolean }>("/auth/verify-email", { token }),
  forgotPassword: (email: string) => api.post<{ sent: boolean }>("/auth/forgot-password", { email }),
  resetPassword: (body: { email: string; code: string; password: string }) => api.post<{ reset: boolean }>("/auth/reset-password", body),
  onboarding: (body: unknown) => api.patch<{ user: SessionUser }>("/auth/onboarding", body).then((result) => ({ ...result, user: withSessionDefaults(result.user) })),
};
