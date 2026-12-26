import { Types } from "mongoose";
import { User } from "../models/User.js";
import { XpTransaction, WeeklyCompetition, LeagueMembership, Reward } from "../models/Gamification.js";
import { weekRangeFor, weekKeyFor, rankRows, leagueMovement, type LeagueConfig } from "@nexora/shared";
import { getSettings } from "./gamificationSettings.js";
import { awardBadge } from "./achievementService.js";
import { applyLeagueMovement } from "./leagueService.js";
import { notify } from "./notificationService.js";
import { audit } from "./moderationService.js";

const PLACEMENT_BADGES: Record<number, string> = { 1: "gold_champion", 2: "silver_champion", 3: "bronze_champion" };

/**
 * Finalise a completed competition week (Monday–Sunday, UTC):
 * 1. freeze standings, 2. award champion badges, 3. create pending rewards,
 * 4. move leagues, 5. archive. Lifetime XP and levels are never touched.
 * Idempotent: a week already finalized returns the stored record unchanged.
 */
export async function finalizeWeek(weekKey: string, actorId?: string) {
  const existing = await WeeklyCompetition.findOne({ weekKey });
  if (existing && existing.status !== "active") return existing;

  const { start, end } = weekRangeFor(new Date(weekKey + "T00:00:00Z"));
  const agg = await XpTransaction.aggregate([
    { $match: { weekKey } },
    { $group: { _id: "$user", score: { $sum: "$amount" } } },
  ]);
  // Staff never take a weekly placement or prize.
  const users = await User.find({ _id: { $in: agg.map((a) => a._id) }, status: "active", role: { $nin: ["admin", "super_admin"] } })
    .select("username displayName totalXp currentStreak").lean();
  const byId = new Map(users.map((u) => [String(u._id), u]));
  const ranked = rankRows(agg.filter((a) => byId.has(String(a._id))).map((a) => ({
    userId: String(a._id), username: (byId.get(String(a._id)) as any)?.username ?? "",
    score: a.score, lifetimeXp: (byId.get(String(a._id)) as any)?.totalXp ?? 0,
    streak: (byId.get(String(a._id)) as any)?.currentStreak ?? 0,
  })));

  const standings = ranked.map((r) => ({ user: new Types.ObjectId(r.userId), score: r.score, lifetimeXp: r.lifetimeXp, streak: r.streak, rank: r.rank }));
  const winners: { rank: number; user: Types.ObjectId; badgeKey?: string; rewardId?: Types.ObjectId }[] = [];
  for (const r of ranked.slice(0, 3)) {
    const badgeKey = PLACEMENT_BADGES[r.rank];
    await awardBadge(r.userId, badgeKey);
    const reward = await Reward.findOneAndUpdate(
      { user: r.userId, sourceType: "weekly", sourceId: weekKey, placement: r.rank },
      { $setOnInsert: { user: r.userId, sourceType: "weekly", sourceId: weekKey, placement: r.rank, status: "pending_verification" } },
      { upsert: true, new: true },
    );
    winners.push({ rank: r.rank, user: new Types.ObjectId(r.userId), badgeKey, rewardId: reward._id });
    void notify(r.userId, "community_update", `Weekly competition: you placed #${r.rank}!`, `You earned the ${badgeKey.replace("_", " ")} badge. Your reward awaits verification by an administrator.`, { link: "/rewards", entityType: "weekly", entityId: weekKey });
  }
  if (ranked.length >= 10) {
    const tenth = ranked[9];
    await awardBadge(tenth.userId, "top_ten");
  }

  // League movements, computed inside each league from weekly rank.
  const settings = await getSettings();
  const memberships = await LeagueMembership.find().lean();
  const byLeague = new Map<string, any[]>();
  for (const m of memberships) {
    const score = agg.find((a) => String(a._id) === String(m.user))?.score ?? 0;
    if (!byLeague.has(m.league)) byLeague.set(m.league, []);
    byLeague.get(m.league)!.push({ userId: String(m.user), score });
  }
  for (const [league, entries] of byLeague) {
    const config: LeagueConfig | undefined = settings.leagueConfigs.find((c) => c.key === league);
    if (!config) continue;
    const sorted = [...entries].sort((a, b) => b.score - a.score);
    for (const [i, entry] of sorted.entries()) {
      const movement = leagueMovement(config, sorted.length, i + 1);
      await applyLeagueMovement(entry.userId, movement, weekKey);
    }
  }

  const doc = await WeeklyCompetition.findOneAndUpdate(
    { weekKey },
    { $set: { weekKey, start, end, status: "finalized", standings, winners, finalizedAt: new Date() } },
    { upsert: true, new: true },
  );
  if (actorId) await audit(new Types.ObjectId(actorId), "weekly.finalize", "weekly_competition", weekKey, { winners: winners.length });
  return doc;
}

export async function archiveWeek(weekKey: string, actorId?: string) {
  const doc = await WeeklyCompetition.findOne({ weekKey });
  if (!doc) throw Object.assign(new Error("Week not found"), { status: 404 });
  if (doc.status === "archived") return doc;
  if (doc.status !== "finalized") throw Object.assign(new Error("Finalize the week before archiving"), { status: 409 });
  doc.status = "archived";
  doc.archivedAt = new Date();
  await doc.save();
  if (actorId) await audit(new Types.ObjectId(actorId), "weekly.archive", "weekly_competition", weekKey);
  return doc;
}

export async function previousWeekKey(): Promise<string> {
  const monday = new Date(new Date().getTime() - 7 * 86400000);
  return weekKeyFor(monday);
}
