import { Types } from "mongoose";
import { User } from "../models/User.js";
import { XpTransaction, WeeklyCompetition } from "../models/Gamification.js";
import { Friendship } from "../models/Friendship.js";
import { GroupMember } from "../models/Group.js";
import { rankRows, weekKeyFor, monthKeyFor } from "@nexora/shared";

/**
 * Staff are not competitors. Administrators and super-admins never appear in a
 * student leaderboard, even if their account has XP from testing — otherwise the
 * rankings (and the prizes attached to them) would be wrong.
 */
const NOT_STAFF = { role: { $nin: ["admin", "super_admin"] } };

interface RowInput { userId: string; username: string; displayName: string; avatar?: string | null; country?: string | null; score: number; lifetimeXp: number; streak: number }

async function enrich(rows: { user: string; score: number }[]) {
  if (!rows.length) return [];
  const users = await User.find({ _id: { $in: rows.map((r) => new Types.ObjectId(r.user)) }, ...NOT_STAFF })
    .select("username displayName avatarUrl country totalXp currentStreak privacy").lean();
  const byId = new Map(users.map((u) => [String(u._id), u]));
  // Rows belonging to staff simply drop out of the ranking.
  return rows.filter((r) => byId.has(r.user)).map((r) => {
    const u: any = byId.get(r.user);
    return {
      userId: r.user, username: u?.username ?? "", displayName: u?.displayName ?? "",
      avatar: u?.avatarUrl ?? null, country: u?.privacy?.showCountry === false ? null : (u?.country ?? null),
      score: r.score, lifetimeXp: u?.totalXp ?? 0, streak: u?.currentStreak ?? 0,
    } satisfies RowInput;
  });
}

function page<T extends { rank: number }>(rows: T[], pageNum: number, limit: number) {
  const safeLimit = Math.min(Math.max(limit || 20, 1), 100);
  const start = (Math.max(pageNum || 1, 1) - 1) * safeLimit;
  return { rows: rows.slice(start, start + safeLimit), total: rows.length, page: Math.max(pageNum || 1, 1), limit: safeLimit };
}

async function aggregateScore(filter: Record<string, unknown>, groupBy: "user" | "user_subject") {
  const pipeline: any[] = [
    { $match: filter },
    { $group: { _id: groupBy === "user_subject" ? { user: "$user", subject: "$subject" } : "$user", score: { $sum: "$amount" } } },
    { $sort: { score: -1 } },
  ];
  return XpTransaction.aggregate(pipeline);
}

/** Lifetime XP leaderboard (all time). */
export async function lifetimeLeaderboard(pageNum = 1, limit = 20) {
  const users = await User.find({ status: "active", totalXp: { $gt: 0 }, ...NOT_STAFF }).sort({ totalXp: -1 }).limit(500)
    .select("username displayName avatarUrl country totalXp currentStreak privacy").lean();
  const ranked = rankRows(users.map((u: any) => ({ userId: String(u._id), username: u.username, displayName: u.displayName, avatar: u.avatarUrl ?? null, country: u.privacy?.showCountry === false ? null : (u.country ?? null), score: u.totalXp, lifetimeXp: u.totalXp, streak: u.currentStreak ?? 0 })));
  return page(ranked, pageNum, limit);
}

export async function weeklyLeaderboard(pageNum = 1, limit = 20) {
  const agg = await aggregateScore({ weekKey: weekKeyFor(new Date()) }, "user");
  const enriched = await enrich(agg.map((a) => ({ user: String(a._id), score: a.score })));
  return { ...page(rankRows(enriched), pageNum, limit), period: { type: "weekly", key: weekKeyFor(new Date()) } };
}

export async function monthlyLeaderboard(pageNum = 1, limit = 20) {
  const agg = await aggregateScore({ monthKey: monthKeyFor(new Date()) }, "user");
  const enriched = await enrich(agg.map((a) => ({ user: String(a._id), score: a.score })));
  return { ...page(rankRows(enriched), pageNum, limit), period: { type: "monthly", key: monthKeyFor(new Date()) } };
}

export async function countryLeaderboard(country: string, pageNum = 1, limit = 20) {
  const users = await User.find({ status: "active", country, totalXp: { $gt: 0 }, ...NOT_STAFF }).sort({ totalXp: -1 }).limit(500)
    .select("username displayName avatarUrl totalXp currentStreak").lean();
  const ranked = rankRows(users.map((u: any) => ({ userId: String(u._id), username: u.username, displayName: u.displayName, avatar: u.avatarUrl ?? null, country, score: u.totalXp, lifetimeXp: u.totalXp, streak: u.currentStreak ?? 0 })));
  return page(ranked, pageNum, limit);
}

export async function friendsLeaderboard(meId: string, pageNum = 1, limit = 20) {
  const docs = await Friendship.find({ status: "accepted", $or: [{ userA: meId }, { userB: meId }] }).select("userA userB").lean();
  const ids = new Set<string>([meId]);
  for (const d of docs) { ids.add(String(d.userA)); ids.add(String(d.userB)); }
  const users = await User.find({ _id: { $in: [...ids].map((id) => new Types.ObjectId(id)) }, status: "active", ...NOT_STAFF }).sort({ totalXp: -1 })
    .select("username displayName avatarUrl country totalXp currentStreak privacy").lean();
  const ranked = rankRows(users.map((u: any) => ({ userId: String(u._id), username: u.username, displayName: u.displayName, avatar: u.avatarUrl ?? null, country: u.privacy?.showCountry === false ? null : (u.country ?? null), score: u.totalXp, lifetimeXp: u.totalXp, streak: u.currentStreak ?? 0 })));
  return page(ranked, pageNum, limit);
}

export async function groupLeaderboard(groupId: string, pageNum = 1, limit = 20) {
  const members = await GroupMember.find({ group: groupId, status: "joined" }).select("user").lean();
  const users = await User.find({ _id: { $in: members.map((m) => m.user) }, status: "active", ...NOT_STAFF }).sort({ totalXp: -1 })
    .select("username displayName avatarUrl country totalXp currentStreak privacy").lean();
  const ranked = rankRows(users.map((u: any) => ({ userId: String(u._id), username: u.username, displayName: u.displayName, avatar: u.avatarUrl ?? null, country: u.privacy?.showCountry === false ? null : (u.country ?? null), score: u.totalXp, lifetimeXp: u.totalXp, streak: u.currentStreak ?? 0 })));
  return page(ranked, pageNum, limit);
}

export async function subjectLeaderboard(subject: string, pageNum = 1, limit = 20) {
  const agg = await aggregateScore({ subject }, "user");
  const enriched = await enrich(agg.map((a) => ({ user: String(a._id), score: a.score })));
  return { ...page(rankRows(enriched), pageNum, limit), subject };
}

/** Archived weekly standings (ranking history). */
export async function weeklyHistory(limit = 10) {
  return WeeklyCompetition.find({ status: { $in: ["finalized", "archived"] } }).sort({ start: -1 }).limit(limit)
    .select("weekKey start end status winners standings").lean();
}

export async function weeklyCompetitionStatus() {
  const key = weekKeyFor(new Date());
  const current = await WeeklyCompetition.findOne({ weekKey: key }).lean();
  return { weekKey: key, status: current?.status ?? "active", finalizedAt: current?.finalizedAt ?? null };
}
