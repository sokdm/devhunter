const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1";

export class ApiRequestError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    ...init,
  });
  const json = (await res.json().catch(() => ({}))) as { success?: boolean; data?: T; error?: { code?: string; message?: string } };
  if (!res.ok || json.success === false) {
    throw new ApiRequestError(res.status, json.error?.code ?? "REQUEST_FAILED", json.error?.message ?? `Request failed (${res.status})`);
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
  emailVerified: boolean; onboardingCompleted: boolean; totalXp: number; level: number; levelName: string;
  currentStreak: number; country?: string; preferredLanguage?: string; avatarUrl?: string;
  subjectsOfInterest?: string[]; learningGoals?: string[]; educationLevel?: string;
}

export const authApi = {
  register: (body: unknown) => api.post<{ user: SessionUser; emailVerificationSent: boolean }>("/auth/register", body),
  login: (body: unknown) => api.post<{ user: SessionUser }>("/auth/login", body),
  logout: () => api.post<{ loggedOut: boolean }>("/auth/logout"),
  me: () => api.get<{ user: SessionUser }>("/auth/me"),
  refresh: () => api.post<{ user: SessionUser }>("/auth/refresh"),
  verifyEmail: (token: string) => api.post<{ verified: boolean }>("/auth/verify-email", { token }),
  forgotPassword: (email: string) => api.post<{ sent: boolean }>("/auth/forgot-password", { email }),
  resetPassword: (body: { email: string; code: string; password: string }) => api.post<{ reset: boolean }>("/auth/reset-password", body),
  onboarding: (body: unknown) => api.patch<{ user: SessionUser }>("/auth/onboarding", body),
};
