import { api } from "./api";

export interface LevelInfo {
  level: number; name: string; xp: number;
  nextLevel: { level: number; name: string; xpRequired: number } | null; progressPercent: number;
}
export interface LeaderboardRow {
  userId: string; username: string; displayName: string; avatar?: string | null;
  country?: string | null; score: number; lifetimeXp: number; streak: number; rank: number;
}
export interface Page<T> { rows: T[]; total: number; page: number; limit: number }

export const gamificationApi = {
  summary: () => api.get<any>("/gamification/me/summary"),
  xpHistory: () => api.get<any[]>("/gamification/me/xp-history"),
  levelHistory: () => api.get<any[]>("/gamification/me/level-history"),
  streak: () => api.get<any>("/gamification/me/streak"),
  badges: () => api.get<any[]>("/gamification/me/badges"),
  badgeCatalog: () => api.get<any[]>("/gamification/badges/catalog"),
  myLeague: () => api.get<any>("/gamification/me/league"),
  leagueStandings: (league: string, page = 1, limit = 20) => api.get<Page<any>>(`/gamification/leagues/${league}?page=${page}&limit=${limit}`),
  global: (page = 1, limit = 20) => api.get<Page<LeaderboardRow>>(`/gamification/leaderboards/global?page=${page}&limit=${limit}`),
  weekly: (page = 1, limit = 20) => api.get<Page<LeaderboardRow>>(`/gamification/leaderboards/weekly?page=${page}&limit=${limit}`),
  monthly: (page = 1, limit = 20) => api.get<Page<LeaderboardRow>>(`/gamification/leaderboards/monthly?page=${page}&limit=${limit}`),
  country: (country: string, page = 1, limit = 20) => api.get<Page<LeaderboardRow>>(`/gamification/leaderboards/country?country=${encodeURIComponent(country)}&page=${page}&limit=${limit}`),
  friends: (page = 1, limit = 20) => api.get<Page<LeaderboardRow>>(`/gamification/leaderboards/friends?page=${page}&limit=${limit}`),
  group: (id: string, page = 1, limit = 20) => api.get<Page<LeaderboardRow>>(`/gamification/leaderboards/group/${id}?page=${page}&limit=${limit}`),
  subject: (subject: string, page = 1, limit = 20) => api.get<Page<LeaderboardRow>>(`/gamification/leaderboards/subject?subject=${encodeURIComponent(subject)}&page=${page}&limit=${limit}`),
  history: () => api.get<any[]>("/gamification/leaderboards/history"),
  tournaments: (status?: string) => api.get<any[]>(`/gamification/tournaments${status ? `?status=${status}` : ""}`),
  tournament: (id: string) => api.get<any>(`/gamification/tournaments/${id}`),
  registerTournament: (id: string) => api.post(`/gamification/tournaments/${id}/register`, {}),
  tournamentPaper: (id: string) => api.get<any>(`/gamification/tournaments/${id}/paper`),
  submitTournament: (id: string, answers: Record<string, unknown>, timeSpentSeconds: number) => api.post(`/gamification/tournaments/${id}/submit`, { answers, timeSpentSeconds }),
  myEntries: () => api.get<any[]>("/gamification/tournaments/me/entries"),
  myRewards: () => api.get<any[]>("/gamification/rewards/mine"),
  prizes: () => api.get<any[]>("/gamification/prizes"),
  missions: () => api.get<{ dayKey: string; missions: any[] }>("/gamification/missions"),
  claimMission: (missionId: string) => api.post("/gamification/missions/claim", { missionId }),
  battleHistory: () => api.get<any[]>("/gamification/battles/history"),
};
