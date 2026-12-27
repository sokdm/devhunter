import { User } from "../models/User.js";
import { Streak } from "../models/Gamification.js";
import { computeStreakTransition, localDayKey } from "@nexora/shared";
import { notify } from "./notificationService.js";
import { checkAchievements } from "./achievementService.js";

/**
 * Record valid learning activity in the user's configured time zone.
 * Streaks reset at the user's local midnight — never at a universal UTC midnight.
 * Gentle by design: missing a day resets the counter, but nothing punitive happens.
 */
export async function recordActivity(userId: string): Promise<{ currentStreak: number; longestStreak: number; changed: boolean }> {
  const user = await User.findById(userId).select("timeZone").lean();
  const timeZone = user?.timeZone ?? "UTC";
  const todayKey = localDayKey(new Date(), timeZone);
  const doc = await Streak.findOneAndUpdate(
    { user: userId },
    { $setOnInsert: { currentStreak: 0, longestStreak: 0, lastActiveDay: "", timeZone, history: [] } },
    { upsert: true, new: true },
  );
  const next = computeStreakTransition(doc.lastActiveDay || null, doc.currentStreak, todayKey);
  if (!next.changed) {
    // Repair the legacy user-level value as users return after this deployment.
    await User.updateOne({ _id: userId }, { $set: { currentStreak: doc.currentStreak } });
    return { currentStreak: doc.currentStreak, longestStreak: doc.longestStreak, changed: false };
  }
  const longest = Math.max(doc.longestStreak, next.currentStreak);
  doc.currentStreak = next.currentStreak;
  doc.longestStreak = longest;
  doc.lastActiveDay = todayKey;
  doc.timeZone = timeZone;
  if (!doc.history.includes(todayKey)) doc.history.push(todayKey);
  await doc.save();
  // User.currentStreak is the denormalized value consumed by the sidebar,
  // profiles and leaderboards. Keep it in sync with the canonical Streak row.
  await User.updateOne({ _id: userId }, { $set: { currentStreak: next.currentStreak } });
  if (next.currentStreak > 0 && next.currentStreak % 7 === 0) {
    void notify(userId, "community_update", `${next.currentStreak}-day streak!`, "Keep the momentum going — one small learning step each day.", { link: "/dashboard", entityType: "streak", entityId: todayKey });
  }
  void checkAchievements(userId, { streakDays: next.currentStreak }).catch(() => undefined);
  return { currentStreak: next.currentStreak, longestStreak: longest, changed: true };
}

export async function getMyStreak(userId: string) {
  const doc = await Streak.findOne({ user: userId }).lean();
  if (doc) return doc;
  const user = await User.findById(userId).select("currentStreak").lean();
  return { user: userId, currentStreak: user?.currentStreak ?? 0, longestStreak: user?.currentStreak ?? 0, lastActiveDay: "", history: [] };
}
