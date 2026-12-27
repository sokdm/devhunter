import { CLIENT_API_BASE } from "./api-base";

/**
 * The admin console calls its own origin (`/api/v1`), and a Next route handler
 * proxies to the real API using the server-side `API_URL`. Nothing is baked in
 * at build time, so a wrong or missing `NEXT_PUBLIC_API_URL` can no longer
 * produce a 404 — only a clear "API not configured" message.
 */
const API_URL = CLIENT_API_BASE;

/** Turns an HTTP failure into something an administrator can act on. */
export function describeApiFailure(status: number, message?: string): string {
  if (status === 404) {
    return `${message ?? "Not found"} — the admin console reached its own /api/v1 proxy but the API did not recognise the path. Check that API_URL on the admin service points at the deployed API root (for example https://your-api.onrender.com) and that the API service is redeployed.`;
  }
  if (status === 503) {
    return message ?? "The admin console could not reach the API. Set API_URL on this service and restart it.";
  }
  if (status === 502) {
    return message ?? "The API service could not be reached. It may be asleep or restarting — try again in a moment.";
  }
  return message ?? `Request failed (${status})`;
}

export interface Page<T> {
  data: T[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

/**
 * Paginated endpoints answer `{ data, meta }`. `request` deliberately returns
 * only `data`, so list screens must use this helper — otherwise every table
 * renders "0 accounts" because it is reading `.data` off an array.
 */
async function requestPage<T>(path: string, init?: RequestInit): Promise<Page<T>> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { credentials: "include", headers: { "Content-Type": "application/json" }, ...init });
  } catch {
    throw new Error("The admin console could not reach its own server. Check the service status and reload the page.");
  }
  const json = (await res.json().catch(() => ({}))) as {
    success?: boolean; data?: T[]; meta?: Partial<Page<T>["meta"]>; error?: { message?: string };
  };
  if (!res.ok || json.success === false) throw new Error(describeApiFailure(res.status, json.error?.message));
  const data = Array.isArray(json.data) ? json.data : [];
  const total = Number(json.meta?.total ?? data.length) || 0;
  const limit = Number(json.meta?.limit ?? data.length ?? 20) || 20;
  return {
    data,
    meta: {
      page: Number(json.meta?.page ?? 1) || 1,
      limit,
      total,
      totalPages: Number(json.meta?.totalPages ?? Math.max(1, Math.ceil(total / limit))) || 1,
    },
  };
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { credentials: "include", headers: { "Content-Type": "application/json" }, ...init });
  } catch {
    throw new Error("The admin console could not reach its own server. Check the service status and reload the page.");
  }
  const json = (await res.json().catch(() => ({}))) as { success?: boolean; data?: T; error?: { message?: string } };
  if (!res.ok || json.success === false) throw new Error(describeApiFailure(res.status, json.error?.message));
  return json.data as T;
}
export const adminApi = {
  me: () => request<{ user: { id: string; username: string; displayName: string; role: string } }>("/auth/me"),
  login: (body: unknown) => request<{ user?: { role: string }; mfaRequired?: boolean; challengeToken?: string }>("/auth/login", { method: "POST", body: JSON.stringify(body) }),
  logout: () => request<{ loggedOut: boolean }>("/auth/logout", { method: "POST", body: "{}" }),
  verifyMfa: (body: { challengeToken: string | null; code: string }) => request<{ user: { role: string } }>("/auth/mfa/verify", { method: "POST", body: JSON.stringify(body) }),
  mfaEnroll: () => request<{ secret: string; otpauthUrl: string }>("/auth/mfa/enroll", { method: "POST", body: "{}" }),
  mfaConfirm: (code: string) => request<{ ok: boolean; mfaEnabled: boolean }>("/auth/mfa/confirm", { method: "POST", body: JSON.stringify({ code }) }),
  mfaDisable: (password: string) => request<{ ok: boolean; mfaEnabled: boolean }>("/auth/mfa/disable", { method: "POST", body: JSON.stringify({ password }) }),
  stats: () => request<{ users: number; verified: number; verifiedBadges: number; banned: number; publishedCourses: number; upcomingCompetitions: number; activeLast7Days: number }>("/admin/stats"),
  users: (page = 1, limit = 20, filters: { q?: string; status?: string; verified?: string } = {}) => {
    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (filters.q) params.set("q", filters.q);
    if (filters.status) params.set("status", filters.status);
    if (filters.verified) params.set("verified", filters.verified);
    return requestPage<AdminUser>(`/admin/users?${params.toString()}`);
  },
  verifyUser: (id: string, verified: boolean) => request<{ ok: boolean; verified: boolean; verifiedAt: string | null }>(`/admin/users/${id}/verify`, { method: "PATCH", body: JSON.stringify({ verified }) }),
  banUser: (id: string, banned: boolean, reason?: string) =>
    request<{ ok: boolean; banned: boolean; status: string; banReason: string | null; bannedAt: string | null }>(`/admin/users/${id}/ban`, { method: "PATCH", body: JSON.stringify({ banned, reason }) }),
  setUserPlan: (id: string, plan: string) => request<{ ok: boolean; plan: string }>(`/admin/users/${id}/plan`, { method: "PATCH", body: JSON.stringify({ plan }) }),
};
export interface AdminUser {
  id?: string; username: string; displayName: string; email: string; role: string; status: string; plan?: string;
  emailVerified: boolean; verified?: boolean; verifiedAt?: string | null;
  totalXp: number; currentStreak: number; createdAt?: string; lastLoginAt?: string;
  bannedAt?: string | null; banReason?: string | null;
}

export interface AdminPlan {
  id: string; slug: string; name: string; tagline: string; description: string; tier: string; tierName: string;
  priceLabel: string; amountMinor: number | null; currency: string | null; interval: "month" | "year" | "one_time" | "none";
  intervalLabel: string; features: string[]; badge: string; highlight: boolean; ctaLabel: string;
  checkoutUrl: string; checkoutEnabled: boolean; active: boolean; position: number;
  limits: { dailyAiMessages: number; dailyVisualLessons: number; dailyQuizSubmissions: number; maxBlocksPerLesson: number; maxUploadMb: number; historyDays: number; reasoningPerDay: number; reasoningResetHours: number };
  capabilities: Record<string, boolean>;
  createdAt?: string; updatedAt?: string;
}

export const adminPlansApi = {
  list: () => request<{ plans: AdminPlan[]; tiers: { id: string; name: string; rank: number }[] }>("/admin/plans"),
  create: (body: Partial<AdminPlan>) => request<AdminPlan>("/admin/plans", { method: "POST", body: JSON.stringify(body) }),
  update: (id: string, body: Partial<AdminPlan>) => request<AdminPlan>(`/admin/plans/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  remove: (id: string) => request<{ deleted: boolean }>(`/admin/plans/${id}`, { method: "DELETE" }),
  move: (id: string, direction: "up" | "down") => request<{ moved: boolean }>(`/admin/plans/${id}/move`, { method: "POST", body: JSON.stringify({ direction }) }),
};

export const adminLearningApi = {
  subjects: () => requestPage<{ id: string; name: string; category: string; description?: string }>("/subjects?page=1&limit=100"),
  createSubject: (body: unknown) => request("/subjects", { method: "POST", body: JSON.stringify(body) }),
  reviewQueue: () => request<{ id: string; type: string; subject: string; topic: string; difficulty: string; stem: string; options: string[]; correctAnswer: string | string[]; explanation?: string }[]>("/quizzes/questions/review"),
  reviewQuestion: (id: string, decision: "publish" | "reject") => request(`/quizzes/questions/${id}/review`, { method: "PATCH", body: JSON.stringify({ decision }) }),
  quizzes: () => requestPage<{ id: string; title: string; subject: string; status: string; type: string }>("/quizzes?page=1&limit=50"),
  createQuestion: (body: unknown) => request("/quizzes/questions", { method: "POST", body: JSON.stringify(body) }),
  createQuiz: (body: unknown) => request<{ id: string; title: string; status: string }>("/quizzes", { method: "POST", body: JSON.stringify(body) }),
  publishQuiz: (id: string) => request(`/quizzes/${id}/publish`, { method: "PATCH", body: "{}" }),
  quizDetail: (id: string) => request<{ id: string; title: string; subject: string; questionIds: string[] }>(`/quizzes/${id}`),
  exams: () => requestPage<{ id: string; title: string; category: string; subject: string; status: string; opensAt: string }>("/exams?page=1&limit=50"),
  createExam: (body: unknown) => request("/exams", { method: "POST", body: JSON.stringify(body) }),
};

export interface BankQuestion {
  id: string; subject: string; topic: string; classLevel?: string; difficulty: string; type: string; stem: string;
  options: string[]; correctAnswer: string | string[]; explanation?: string;
  status: "draft" | "published" | "flagged" | "rejected";
  quality?: { score: number; checks: string[]; flags: string[]; verifiedBy?: string };
  served: number; correctServed: number; createdAt?: string;
}

export interface BankStats {
  totals: { generated: number; published: number; drafts: number; flagged: number; generatedLast24h: number };
  subjects: { subject: string; published: number; draft: number; flagged: number }[];
  calibration: { served: number; correct: number; accuracy: number };
  generations: { id: string; subject: string; topic: string; difficulty: string; requested: number; generated: number; rejected: number; model?: string; durationMs: number; source: string; at?: string }[];
}

export interface QuizAnalytics {
  totals: { attempts: number; attemptsLast7d: number; averagePercentage: number; dailyParticipantsToday: number; dailyStartedToday: number };
  strongestTopics: { subject: string; topic: string; accuracy: number; attempts: number }[];
  weakestTopics: { subject: string; topic: string; accuracy: number; attempts: number }[];
}

/** Quiz bank monitoring + moderation. Admins never author questions by hand. */
export const adminQuizApi = {
  stats: () => request<BankStats>("/admin/quizzes/stats"),
  analytics: () => request<QuizAnalytics>("/admin/quizzes/analytics"),
  questions: (params: { status?: string; q?: string; page?: number; limit?: number } = {}) => {
    const search = new URLSearchParams();
    search.set("status", params.status ?? "all");
    if (params.q) search.set("q", params.q);
    search.set("page", String(params.page ?? 1));
    search.set("limit", String(params.limit ?? 20));
    return requestPage<BankQuestion>(`/admin/quizzes/questions?${search.toString()}`);
  },
  moderate: (id: string, action: "approve" | "flag" | "reject") =>
    request<{ id: string; status: string }>(`/admin/quizzes/questions/${id}`, { method: "PATCH", body: JSON.stringify({ action }) }),
  expand: (body: { subject: string; topic: string; classLevel?: string; difficulty?: string; count?: number }) =>
    request<{ prepared: number; generated: number; reused: number; rejected: number; model?: string }>("/admin/quizzes/bank/expand", { method: "POST", body: JSON.stringify(body) }),
};

export interface AdminEvent { id: string; title: string; subject: string; status: string; startsAt: string; endsAt: string; description?: string }
export const adminEventsApi = {
  list: () => request<{ competitions: AdminEvent[] }>("/admin/events"),
  create: (body: { title: string; subject: string; description?: string; format?: string; prizeDescription?: string; startsAt: string; durationMinutes: number }) =>
    request<AdminEvent>("/admin/events", { method: "POST", body: JSON.stringify(body) }),
  setStatus: (id: string, status: "upcoming" | "live" | "ended") => request(`/admin/events/${id}`, { method: "PATCH", body: JSON.stringify({ status }) }),
};

export const adminGamificationApi = {
  settings: () => request<any>("/admin/gamification/settings"),
  updateXpRules: (rules: unknown[]) => request("/admin/gamification/xp-rules", { method: "PATCH", body: JSON.stringify({ rules }) }),
  updateLevelThresholds: (thresholds: unknown[]) => request("/admin/gamification/level-thresholds", { method: "PATCH", body: JSON.stringify({ thresholds }) }),
  updateLeagueConfigs: (configs: unknown[]) => request("/admin/gamification/league-configs", { method: "PATCH", body: JSON.stringify({ configs }) }),
  badges: () => request<any[]>("/admin/gamification/badges"),
  seedBadges: () => request("/admin/gamification/badges/seed", { method: "POST", body: "{}" }),
  createBadge: (body: unknown) => request("/admin/gamification/badges", { method: "POST", body: JSON.stringify(body) }),
  awardBadge: (body: unknown) => request("/admin/gamification/badges/award", { method: "POST", body: JSON.stringify(body) }),
  tournaments: () => request<any[]>("/gamification/tournaments"),
  createTournament: (body: unknown) => request("/admin/tournaments", { method: "POST", body: JSON.stringify(body) }),
  transitionTournament: (id: string, to: string) => request(`/admin/tournaments/${id}/transition`, { method: "POST", body: JSON.stringify({ to }) }),
  finalizeResults: (id: string) => request(`/admin/tournaments/${id}/finalize-results`, { method: "POST", body: "{}" }),
  issueRewards: (id: string) => request(`/admin/tournaments/${id}/issue-rewards`, { method: "POST", body: "{}" }),
  prizes: () => request<any[]>("/admin/prizes"),
  createPrize: (body: unknown) => request("/admin/prizes", { method: "POST", body: JSON.stringify(body) }),
  rewards: (status?: string) => request<any[]>(`/admin/rewards${status ? `?status=${status}` : ""}`),
  rewardAction: (id: string, action: string, note?: string) => request(`/admin/rewards/${id}/${action}`, { method: "POST", body: JSON.stringify({ note }) }),
  announcements: () => request<any[]>("/admin/announcements"),
  createAnnouncement: (body: unknown) => request("/admin/announcements", { method: "POST", body: JSON.stringify(body) }),
  sendAnnouncement: (id: string) => request(`/admin/announcements/${id}/send`, { method: "POST", body: "{}" }),
  finalizeWeekly: (weekKey?: string) => request("/admin/competitions/weekly/finalize", { method: "POST", body: JSON.stringify({ weekKey }) }),
  archiveWeekly: (weekKey: string) => request("/admin/competitions/weekly/archive", { method: "POST", body: JSON.stringify({ weekKey }) }),
  suspendUser: (id: string) => request(`/admin/users/${id}/suspend`, { method: "POST", body: "{}" }),
  restoreUser: (id: string) => request(`/admin/users/${id}/restore`, { method: "POST", body: "{}" }),
  setUserPlan: (id: string, plan: string) => request(`/admin/users/${id}/plan`, { method: "PATCH", body: JSON.stringify({ plan }) }),
  setUserVerified: (id: string, verified: boolean) => request<{ ok: boolean; verified: boolean }>(`/admin/users/${id}/verify`, { method: "PATCH", body: JSON.stringify({ verified }) }),
};

export interface AdminChannel { id: string; name: string; slug: string; category: string; description: string; messages: number; lastMessageAt?: string | null }
export interface AdminChatMessage {
  id: string; content: string; kind: string; createdAt: string; pinned: boolean;
  author: { id: string; displayName: string; username: string; verified?: boolean; avatar?: string | null };
}
export const adminCommunityApi = {
  channels: () => request<{ channels: AdminChannel[] }>("/admin/community/channels"),
  messages: (channelId: string) => request<{ messages: AdminChatMessage[] }>(`/admin/community/messages?channelId=${channelId}`),
  broadcast: (body: { channelId: string; content: string; kind?: string; url?: string; name?: string; pin?: boolean }) =>
    request<AdminChatMessage>("/admin/community/broadcast", { method: "POST", body: JSON.stringify(body) }),
};
