import { z } from "zod";
import { XP_LEVELS, type XpLevel } from "./catalog.js";

/** XP sources. Every award is a backend-validated, deduplicated transaction. */
export const XP_SOURCES = ["lesson", "quiz", "exam", "mission", "battle", "tournament", "streak_bonus", "daily_login", "tutor_chat", "admin"] as const;
export type XpSource = (typeof XP_SOURCES)[number];

export interface XpRule { source: XpSource; amount: number; dailyCap?: number; enabled: boolean }
export const DEFAULT_XP_RULES: XpRule[] = [
  { source: "lesson", amount: 10, enabled: true },
  { source: "quiz", amount: 25, enabled: true },
  { source: "exam", amount: 50, enabled: true },
  { source: "mission", amount: 15, dailyCap: 45, enabled: true },
  { source: "battle", amount: 20, enabled: true },
  { source: "tournament", amount: 100, enabled: true },
  { source: "streak_bonus", amount: 30, dailyCap: 30, enabled: true },
  // Showing up every day is worth something, and so is studying with the tutor.
  { source: "daily_login", amount: 10, dailyCap: 10, enabled: true },
  { source: "tutor_chat", amount: 2, dailyCap: 20, enabled: true },
  { source: "admin", amount: 0, enabled: true },
];

export interface LevelThreshold { level: number; name: string; xpRequired: number }
export const DEFAULT_LEVEL_THRESHOLDS: LevelThreshold[] = XP_LEVELS.map((l) => ({ level: l.level, name: l.name, xpRequired: l.xpRequired }));

/** Level lookup against a (possibly admin-configured) threshold table. */
export function levelForXpWithThresholds(xp: number, thresholds: readonly LevelThreshold[]): LevelThreshold {
  const sorted = [...thresholds].sort((a, b) => a.xpRequired - b.xpRequired);
  let current = sorted[0] ?? { level: 1, name: "Novice", xpRequired: 0 };
  for (const entry of sorted) if (xp >= entry.xpRequired) current = entry;
  return current;
}

export function nextLevelThreshold(xp: number, thresholds: readonly LevelThreshold[]): LevelThreshold | null {
  const sorted = [...thresholds].sort((a, b) => a.xpRequired - b.xpRequired);
  return sorted.find((t) => t.xpRequired > xp) ?? null;
}

// ---------- Competition periods (Monday–Sunday, UTC calendar weeks) ----------
export function mondayOfWeek(date: Date): Date {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay(); // 0 Sun .. 6 Sat
  const offset = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + offset);
  return d;
}
export function weekKeyFor(date: Date): string {
  const monday = mondayOfWeek(date);
  return `${monday.getUTCFullYear()}-${String(monday.getUTCMonth() + 1).padStart(2, "0")}-${String(monday.getUTCDate()).padStart(2, "0")}`;
}
export function monthKeyFor(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}
export function weekRangeFor(date: Date): { start: Date; end: Date } {
  const start = mondayOfWeek(date);
  const end = new Date(start.getTime() + 7 * 86400000);
  return { start, end };
}

// ---------- Time-zone-aware local day (for streaks) ----------
export function localDayKey(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}
export function previousDayKey(dayKey: string): string {
  const [y, m, d] = dayKey.split("-").map(Number);
  const prev = new Date(Date.UTC(y, m - 1, d - 1));
  return `${prev.getUTCFullYear()}-${String(prev.getUTCMonth() + 1).padStart(2, "0")}-${String(prev.getUTCDate()).padStart(2, "0")}`;
}

/** Pure streak transition: given last active local day, current streak and today, compute the new state. */
export function computeStreakTransition(lastActiveDay: string | null, currentStreak: number, todayKey: string): { currentStreak: number; changed: boolean } {
  if (lastActiveDay === todayKey) return { currentStreak, changed: false };
  if (lastActiveDay === previousDayKey(todayKey)) return { currentStreak: currentStreak + 1, changed: true };
  return { currentStreak: 1, changed: true };
}

// ---------- Leaderboard ordering (server-calculated) ----------
// Tie-break: competition score desc, lifetime XP desc, streak desc, username asc.
export interface Rankable { username: string; score: number; lifetimeXp: number; streak: number }
export function compareRanked(a: Rankable, b: Rankable): number {
  if (b.score !== a.score) return b.score - a.score;
  if (b.lifetimeXp !== a.lifetimeXp) return b.lifetimeXp - a.lifetimeXp;
  if (b.streak !== a.streak) return b.streak - a.streak;
  return a.username.localeCompare(b.username);
}
export function rankRows<T extends Rankable>(rows: T[]): (T & { rank: number })[] {
  const sorted = [...rows].sort(compareRanked);
  let rank = 1;
  return sorted.map((row, i) => {
    if (i > 0 && compareRanked(sorted[i - 1], row) !== 0) rank = i + 1;
    return { ...row, rank };
  });
}

// ---------- Leagues ----------
export const LEAGUES = ["bronze", "silver", "gold", "platinum", "diamond", "champion"] as const;
export type LeagueKey = (typeof LEAGUES)[number];
export interface LeagueConfig { key: LeagueKey; name: string; order: number; promoteTopN: number; demoteBottomN: number; minMembers: number }
export const DEFAULT_LEAGUE_CONFIGS: LeagueConfig[] = [
  { key: "bronze", name: "Bronze", order: 0, promoteTopN: 5, demoteBottomN: 0, minMembers: 5 },
  { key: "silver", name: "Silver", order: 1, promoteTopN: 4, demoteBottomN: 3, minMembers: 5 },
  { key: "gold", name: "Gold", order: 2, promoteTopN: 3, demoteBottomN: 3, minMembers: 5 },
  { key: "platinum", name: "Platinum", order: 3, promoteTopN: 2, demoteBottomN: 2, minMembers: 5 },
  { key: "diamond", name: "Diamond", order: 4, promoteTopN: 1, demoteBottomN: 1, minMembers: 5 },
  { key: "champion", name: "Champion", order: 5, promoteTopN: 0, demoteBottomN: 1, minMembers: 5 },
];
export function leagueIndex(key: LeagueKey): number { return LEAGUES.indexOf(key); }
/** League movement after a weekly reset, given a student's weekly rank inside their league. */
export function leagueMovement(config: LeagueConfig, leagueSize: number, weeklyRank: number): "promote" | "demote" | "stay" {
  if (leagueSize < config.minMembers || config.key === "champion") {
    if (config.key === "champion" && weeklyRank > leagueSize - config.demoteBottomN && config.demoteBottomN > 0 && leagueSize >= config.minMembers) return "demote";
    return "stay";
  }
  if (weeklyRank <= config.promoteTopN && config.order < LEAGUES.length - 1) return "promote";
  if (weeklyRank > leagueSize - config.demoteBottomN && config.demoteBottomN > 0) return "demote";
  return "stay";
}

// ---------- Student tiers (reputation, earned — never purchased) ----------
export const TIERS = ["newcomer", "learner", "scholar", "expert", "elite_scholar", "global_champion"] as const;
export type TierKey = (typeof TIERS)[number];
export interface TierDef { key: TierKey; name: string; title: string; minLevel: number; minAchievements?: number; requiresChampion?: boolean }
export const TIER_DEFS: TierDef[] = [
  { key: "newcomer", name: "Newcomer", title: "Newcomer", minLevel: 1 },
  { key: "learner", name: "Learner", title: "Learner", minLevel: 2 },
  { key: "scholar", name: "Scholar", title: "Scholar", minLevel: 4, minAchievements: 3 },
  { key: "expert", name: "Expert", title: "Expert", minLevel: 5, minAchievements: 6 },
  { key: "elite_scholar", name: "Elite Scholar", title: "Elite Scholar", minLevel: 6, minAchievements: 10 },
  { key: "global_champion", name: "Global Champion", title: "Global Champion", minLevel: 7, requiresChampion: true },
];
export function tierFor(level: number, achievementCount: number, hasChampionBadge: boolean): TierDef {
  let current = TIER_DEFS[0];
  for (const t of TIER_DEFS) {
    if (level >= t.minLevel && (t.minAchievements ?? 0) <= achievementCount && (!t.requiresChampion || hasChampionBadge)) current = t;
  }
  return current;
}

// ---------- Achievements ----------
export const ACHIEVEMENT_CATEGORIES = ["learning", "consistency", "competition", "community"] as const;
export const RARITIES = ["common", "rare", "epic", "legendary"] as const;
export type AchievementCondition =
  | { type: "lessons_completed"; count: number }
  | { type: "quizzes_completed"; count: number }
  | { type: "perfect_quiz" }
  | { type: "course_completed" }
  | { type: "revision_master" }
  | { type: "streak_days"; count: number }
  | { type: "tournaments_played"; count: number }
  | { type: "top_ten" }
  | { type: "champion"; placement: 1 | 2 | 3 }
  | { type: "groups_joined"; count: number }
  | { type: "messages_sent"; count: number }
  | { type: "xp_total"; count: number };
export interface AchievementDef {
  key: string; name: string; description: string; icon: string;
  category: (typeof ACHIEVEMENT_CATEGORIES)[number]; rarity: (typeof RARITIES)[number];
  condition: AchievementCondition; visibility: "public" | "private"; isActive: boolean;
}
export const ACHIEVEMENT_CATALOG: AchievementDef[] = [
  { key: "first_lesson", name: "First Lesson", description: "Complete your first lesson.", icon: "📖", category: "learning", rarity: "common", condition: { type: "lessons_completed", count: 1 }, visibility: "public", isActive: true },
  { key: "first_quiz", name: "First Quiz", description: "Submit your first quiz attempt.", icon: "📝", category: "learning", rarity: "common", condition: { type: "quizzes_completed", count: 1 }, visibility: "public", isActive: true },
  { key: "perfect_quiz", name: "Perfect Quiz", description: "Score 100% on a quiz.", icon: "💯", category: "learning", rarity: "rare", condition: { type: "perfect_quiz" }, visibility: "public", isActive: true },
  { key: "course_completed", name: "Course Completed", description: "Complete every lesson in a course.", icon: "🎓", category: "learning", rarity: "epic", condition: { type: "course_completed" }, visibility: "public", isActive: true },
  { key: "revision_master", name: "Revision Master", description: "Pass a quiz after a previous attempt scored below 50%.", icon: "🔁", category: "learning", rarity: "rare", condition: { type: "revision_master" }, visibility: "public", isActive: true },
  { key: "streak_3", name: "Three-Day Streak", description: "Learn on three consecutive days.", icon: "🔥", category: "consistency", rarity: "common", condition: { type: "streak_days", count: 3 }, visibility: "public", isActive: true },
  { key: "streak_7", name: "Seven-Day Streak", description: "Learn on seven consecutive days.", icon: "🔥", category: "consistency", rarity: "rare", condition: { type: "streak_days", count: 7 }, visibility: "public", isActive: true },
  { key: "streak_30", name: "Thirty-Day Streak", description: "Learn on thirty consecutive days.", icon: "🏆", category: "consistency", rarity: "legendary", condition: { type: "streak_days", count: 30 }, visibility: "public", isActive: true },
  { key: "consistent_learner", name: "Consistent Learner", description: "Earn XP in four different weeks.", icon: "📅", category: "consistency", rarity: "epic", condition: { type: "xp_total", count: 200 }, visibility: "public", isActive: true },
  { key: "first_tournament", name: "First Tournament", description: "Take part in your first tournament.", icon: "⚔️", category: "competition", rarity: "common", condition: { type: "tournaments_played", count: 1 }, visibility: "public", isActive: true },
  { key: "top_ten", name: "Top Ten", description: "Finish in the weekly top ten.", icon: "⭐", category: "competition", rarity: "rare", condition: { type: "top_ten" }, visibility: "public", isActive: true },
  { key: "bronze_champion", name: "Bronze Champion", description: "Finish third in a weekly competition.", icon: "🥉", category: "competition", rarity: "epic", condition: { type: "champion", placement: 3 }, visibility: "public", isActive: true },
  { key: "silver_champion", name: "Silver Champion", description: "Finish second in a weekly competition.", icon: "🥈", category: "competition", rarity: "epic", condition: { type: "champion", placement: 2 }, visibility: "public", isActive: true },
  { key: "gold_champion", name: "Gold Champion", description: "Win a weekly competition.", icon: "🥇", category: "competition", rarity: "legendary", condition: { type: "champion", placement: 1 }, visibility: "public", isActive: true },
  { key: "first_group", name: "First Group", description: "Join your first student group.", icon: "👥", category: "community", rarity: "common", condition: { type: "groups_joined", count: 1 }, visibility: "public", isActive: true },
  { key: "helpful_contributor", name: "Helpful Contributor", description: "Send 20 messages in world chat and groups.", icon: "💬", category: "community", rarity: "rare", condition: { type: "messages_sent", count: 20 }, visibility: "public", isActive: true },
  { key: "community_participant", name: "Community Participant", description: "Earn XP from community activities.", icon: "🌍", category: "community", rarity: "common", condition: { type: "xp_total", count: 50 }, visibility: "public", isActive: true },
];

/** Pure condition check against a snapshot of user statistics. */
export function evaluateCondition(condition: AchievementCondition, stats: Record<string, unknown>): boolean {
  const num = (k: string) => typeof stats[k] === "number" ? stats[k] as number : 0;
  const flag = (k: string) => stats[k] === true;
  switch (condition.type) {
    case "lessons_completed": return num("lessonsCompleted") >= condition.count;
    case "quizzes_completed": return num("quizzesCompleted") >= condition.count;
    case "perfect_quiz": return flag("perfectQuiz");
    case "course_completed": return flag("courseCompleted");
    case "revision_master": return flag("revisionMaster");
    case "streak_days": return num("streakDays") >= condition.count;
    case "tournaments_played": return num("tournamentsPlayed") >= condition.count;
    case "top_ten": return flag("topTen");
    case "champion": return flag(`champion_${condition.placement}`);
    case "groups_joined": return num("groupsJoined") >= condition.count;
    case "messages_sent": return num("messagesSent") >= condition.count;
    case "xp_total": return num("xpTotal") >= condition.count;
  }
}

// ---------- Battles ----------
export const BATTLE_ROUND_SECONDS = 20;
export function battleScore(correct: number, total: number, timeTakenMs: number): { score: number; speedBonus: number } {
  const base = correct * 100;
  const speedBonus = correct > 0 ? Math.max(0, Math.round((1 - timeTakenMs / Math.max(1, total * BATTLE_ROUND_SECONDS * 1000)) * 50)) : 0;
  return { score: base + speedBonus, speedBonus };
}

// ---------- Tournament lifecycle ----------
export const TOURNAMENT_STATUSES = ["draft", "published", "registration", "active", "completed", "results_verification", "rewards_issued", "archived"] as const;
export type TournamentStatus = (typeof TOURNAMENT_STATUSES)[number];
export const TOURNAMENT_TRANSITIONS: Record<TournamentStatus, TournamentStatus[]> = {
  draft: ["published", "archived"],
  published: ["registration", "draft", "archived"],
  registration: ["active", "published", "archived"],
  active: ["completed"],
  completed: ["results_verification"],
  results_verification: ["rewards_issued", "completed"],
  rewards_issued: ["archived"],
  archived: [],
};
export function canTransitionTournament(from: TournamentStatus, to: TournamentStatus): boolean {
  return TOURNAMENT_TRANSITIONS[from].includes(to);
}
export function isTournamentEligible(eligibility: { minLevel?: number; countries?: string[]; requiresVerifiedEmail?: boolean }, user: { level: number; country?: string | null; emailVerified: boolean }): boolean {
  if (eligibility.minLevel && user.level < eligibility.minLevel) return false;
  if (eligibility.countries?.length && !user.country) return false;
  if (eligibility.countries?.length && !eligibility.countries.includes(user.country!)) return false;
  if (eligibility.requiresVerifiedEmail && !user.emailVerified) return false;
  return true;
}

// ---------- Validation ----------
export const xpRulesUpdateSchema = z.object({ rules: z.array(z.object({ source: z.enum(XP_SOURCES), amount: z.number().int().min(0).max(10000), dailyCap: z.number().int().min(1).max(10000).optional(), enabled: z.boolean() })).min(1) });
export const levelThresholdsSchema = z.object({ thresholds: z.array(z.object({ level: z.number().int().min(1), name: z.string().min(1).max(40), xpRequired: z.number().int().min(0) })).min(2) });
export const leagueConfigSchema = z.object({ configs: z.array(z.object({ key: z.enum(LEAGUES), name: z.string().min(1).max(40), order: z.number().int().min(0), promoteTopN: z.number().int().min(0).max(50), demoteBottomN: z.number().int().min(0).max(50), minMembers: z.number().int().min(1).max(1000) })).min(1) });
export const achievementCreateSchema = z.object({
  key: z.string().regex(/^[a-z0-9_]+$/).min(2).max(60), name: z.string().trim().min(2).max(80),
  description: z.string().trim().min(3).max(300), icon: z.string().min(1).max(16),
  category: z.enum(ACHIEVEMENT_CATEGORIES), rarity: z.enum(RARITIES),
  condition: z.record(z.string(), z.union([z.number(), z.string(), z.boolean()])) as unknown as z.ZodType<AchievementCondition>,
  visibility: z.enum(["public", "private"]).default("public"),
});
export const tournamentCreateSchema = z.object({
  name: z.string().trim().min(3).max(120), description: z.string().max(1000).default(""),
  subject: z.string().trim().min(2).max(60).default("General"), category: z.enum(["daily", "weekly", "monthly", "subject", "international", "country", "individual", "team", "group"]).default("weekly"),
  registrationStartsAt: z.string().datetime(), registrationEndsAt: z.string().datetime(),
  startsAt: z.string().datetime(), endsAt: z.string().datetime(),
  eligibility: z.object({ minLevel: z.number().int().min(1).optional(), countries: z.array(z.string()).default([]), requiresVerifiedEmail: z.boolean().default(false) }).default({ countries: [], requiresVerifiedEmail: false }),
  maxParticipants: z.number().int().min(2).max(10000).default(200),
  questionIds: z.array(z.string()).min(1).max(200), timeLimitSeconds: z.number().int().min(60).max(14400).default(600),
  passMark: z.number().int().min(0).max(100).default(50),
});
export const prizeCreateSchema = z.object({
  name: z.string().trim().min(3).max(100), description: z.string().max(500).default(""),
  type: z.enum(["badge", "title", "physical", "book", "equipment", "sponsored", "scholarship", "other"]),
  valueNote: z.string().max(200).optional(), stock: z.number().int().min(0).default(0),
  eligibility: z.object({ minLevel: z.number().int().min(1).optional(), countries: z.array(z.string()).default([]) }).default({ countries: [] }),
  status: z.enum(["draft", "active", "retired"]).default("draft"),
});
export const announcementCreateSchema = z.object({
  title: z.string().trim().min(3).max(120), body: z.string().trim().min(3).max(2000),
  audience: z.object({ type: z.enum(["all", "country", "group", "users"]), country: z.string().optional(), groupId: z.string().optional(), userIds: z.array(z.string()).default([]) }).default({ type: "all", userIds: [] }),
  scheduledAt: z.string().datetime().optional(),
});
export const missionClaimSchema = z.object({ missionId: z.string().min(3).max(60) });
