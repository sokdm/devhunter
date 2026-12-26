const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1";
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { credentials: "include", headers: { "Content-Type": "application/json" }, ...init });
  const json = (await res.json().catch(() => ({}))) as { success?: boolean; data?: T; error?: { message?: string } };
  if (!res.ok || json.success === false) throw new Error(json.error?.message ?? `Request failed (${res.status})`);
  return json.data as T;
}
export const adminApi = {
  me: () => request<{ user: { id: string; username: string; displayName: string; role: string } }>("/auth/me"),
  login: (body: unknown) => request<{ user?: { role: string }; mfaRequired?: boolean; challengeToken?: string }>("/auth/login", { method: "POST", body: JSON.stringify(body) }),
  verifyMfa: (body: { challengeToken: string | null; code: string }) => request<{ user: { role: string } }>("/auth/mfa/verify", { method: "POST", body: JSON.stringify(body) }),
  mfaEnroll: () => request<{ secret: string; otpauthUrl: string }>("/auth/mfa/enroll", { method: "POST", body: "{}" }),
  mfaConfirm: (code: string) => request<{ ok: boolean; mfaEnabled: boolean }>("/auth/mfa/confirm", { method: "POST", body: JSON.stringify({ code }) }),
  mfaDisable: (password: string) => request<{ ok: boolean; mfaEnabled: boolean }>("/auth/mfa/disable", { method: "POST", body: JSON.stringify({ password }) }),
  stats: () => request<{ users: number; verified: number; publishedCourses: number; upcomingCompetitions: number; activeLast7Days: number }>("/admin/stats"),
  users: (page = 1, limit = 20) => request<{ data: AdminUser[]; meta: { page: number; limit: number; total: number; totalPages: number } }>(`/admin/users?page=${page}&limit=${limit}`),
};
export interface AdminUser { id?: string; username: string; displayName: string; email: string; role: string; status: string; plan?: string; emailVerified: boolean; verified?: boolean; totalXp: number; currentStreak: number; createdAt?: string; lastLoginAt?: string }

export const adminLearningApi = {
  subjects: () => request<{ data: { id: string; name: string; category: string; description?: string }[] }>("/subjects?page=1&limit=100"),
  createSubject: (body: unknown) => request("/subjects", { method: "POST", body: JSON.stringify(body) }),
  reviewQueue: () => request<{ id: string; type: string; subject: string; topic: string; difficulty: string; stem: string; options: string[]; correctAnswer: string | string[]; explanation?: string }[]>("/quizzes/questions/review"),
  reviewQuestion: (id: string, decision: "publish" | "reject") => request(`/quizzes/questions/${id}/review`, { method: "PATCH", body: JSON.stringify({ decision }) }),
  quizzes: () => request<{ data: { id: string; title: string; subject: string; status: string; type: string }[] }>("/quizzes?page=1&limit=50"),
  createQuestion: (body: unknown) => request("/quizzes/questions", { method: "POST", body: JSON.stringify(body) }),
  createQuiz: (body: unknown) => request<{ id: string; title: string; status: string }>("/quizzes", { method: "POST", body: JSON.stringify(body) }),
  publishQuiz: (id: string) => request(`/quizzes/${id}/publish`, { method: "PATCH", body: "{}" }),
  quizDetail: (id: string) => request<{ id: string; title: string; subject: string; questionIds: string[] }>(`/quizzes/${id}`),
  exams: () => request<{ data: { id: string; title: string; category: string; subject: string; status: string; opensAt: string }[] }>("/exams?page=1&limit=50"),
  createExam: (body: unknown) => request("/exams", { method: "POST", body: JSON.stringify(body) }),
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
