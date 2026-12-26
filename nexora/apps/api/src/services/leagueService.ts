import { LeagueMembership } from "../models/Gamification.js";
import { DEFAULT_LEAGUE_CONFIGS, leagueMovement, LEAGUES, type LeagueConfig } from "@nexora/shared";
import { getSettings } from "./gamificationSettings.js";

export async function ensureLeague(userId: string) {
  const existing = await LeagueMembership.findOne({ user: userId }).lean();
  if (existing) return existing;
  return LeagueMembership.create({ user: userId, league: "bronze", joinedAt: new Date(), history: [] });
}

export async function myLeague(userId: string) {
  const membership = await ensureLeague(userId);
  const settings = await getSettings();
  const config = settings.leagueConfigs.find((c) => c.key === membership.league) ?? DEFAULT_LEAGUE_CONFIGS[0];
  return { ...membership, config };
}

export async function leagueStandings(league: string, pageNum = 1, limit = 20) {
  const members = await LeagueMembership.find({ league }).select("user").limit(500).lean();
  const { User } = await import("../models/User.js");
  // Staff are excluded from league tables as well as global leaderboards.
  const users = await User.find({ _id: { $in: members.map((m) => m.user) }, status: "active", role: { $nin: ["admin", "super_admin"] } }).sort({ totalXp: -1 })
    .select("username displayName avatarUrl totalXp currentStreak").lean();
  const rows = users.map((u: any) => ({ userId: String(u._id), username: u.username, displayName: u.displayName, avatar: u.avatarUrl ?? null, xp: u.totalXp, streak: u.currentStreak ?? 0 }));
  const safeLimit = Math.min(Math.max(limit || 20, 1), 100);
  return { rows: rows.slice((Math.max(pageNum, 1) - 1) * safeLimit, (Math.max(pageNum, 1) - 1) * safeLimit + safeLimit), total: rows.length, league };
}

/** Move a single member after the weekly reset. Idempotent per week via history check. */
export async function applyLeagueMovement(userId: string, movement: "promote" | "demote" | "stay", weekKey: string) {
  if (movement === "stay") return null;
  const membership = await LeagueMembership.findOne({ user: userId });
  if (!membership) return null;
  if (membership.history.some((h: any) => h.reason === `weekly:${weekKey}`)) return null; // already processed this week
  const currentIndex = LEAGUES.indexOf(membership.league as any);
  const nextIndex = movement === "promote" ? Math.min(currentIndex + 1, LEAGUES.length - 1) : Math.max(currentIndex - 1, 0);
  if (nextIndex === currentIndex) return null;
  membership.history.push({ league: membership.league, from: membership.joinedAt, to: new Date(), reason: `weekly:${weekKey}` });
  membership.league = LEAGUES[nextIndex];
  membership.joinedAt = new Date();
  await membership.save();
  return membership;
}

export async function leagueConfigList() {
  const settings = await getSettings();
  return settings.leagueConfigs;
}

export { leagueMovement };
