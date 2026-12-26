import { Types } from "mongoose";
import { User } from "../models/User.js";
import { XpTransaction, LevelHistory } from "../models/Gamification.js";
import { levelForXpWithThresholds, nextLevelThreshold, weekKeyFor, monthKeyFor, type XpSource } from "@nexora/shared";
import { notify } from "./notificationService.js";
import { getSettings, ruleFor } from "./gamificationSettings.js";

const XP_LABELS: Record<string, string> = {
  lesson: "finishing a lesson",
  quiz: "a quiz",
  exam: "an exam",
  mission: "a daily mission",
  battle: "a battle",
  tournament: "a tournament",
  streak_bonus: "your streak",
  daily_login: "showing up today",
  tutor_chat: "studying with Tessa",
  admin: "an adjustment",
};

export interface AwardInput {
  source: XpSource;
  sourceRef: string; // e.g. "lesson:<id>", "quiz:<attemptId>" — guarantees exactly-once
  amount?: number; // override for lesson xpReward / computed quiz xp; defaults to the configured rule
  subject?: string;
}

/**
 * Award XP on the backend only. Deduplication is enforced by a unique index on
 * (user, source, sourceRef), so retries, double submissions and farming attempts
 * can never pay twice. Daily caps (when configured) block abuse.
 * Returns the amount actually awarded (0 when duplicate / disabled / capped).
 */
export async function awardXp(userId: string, input: AwardInput): Promise<number> {
  const settings = await getSettings();
  const rule = ruleFor(settings.xpRules, input.source);
  if (!rule.enabled) return 0;
  const amount = input.amount ?? rule.amount;
  if (amount <= 0) return 0;

  const user = await User.findById(userId);
  if (!user || user.status !== "active") return 0;

  if (rule.dailyCap) {
    const since = new Date(Date.now() - 24 * 3_600_000);
    const today = await XpTransaction.aggregate([
      { $match: { user: new Types.ObjectId(userId), source: input.source, createdAt: { $gte: since } } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]);
    if ((today[0]?.total ?? 0) + amount > rule.dailyCap) return 0;
  }

  const beforeLevel = levelForXpWithThresholds(user.totalXp, settings.levelThresholds).level;
  try {
    await XpTransaction.create({
      user: new Types.ObjectId(userId), source: input.source, sourceRef: input.sourceRef,
      amount, subject: input.subject, weekKey: weekKeyFor(new Date()), monthKey: monthKeyFor(new Date()),
    });
  } catch (err: any) {
    if (err?.code === 11000) return 0; // duplicate — already awarded
    throw err;
  }
  await User.updateOne({ _id: userId }, { $inc: { totalXp: amount } });

  // Students hear about XP as it lands — not only when they level up. The dedupe
  // key is the ledger reference, so a duplicate award can never double-notify.
  void Promise.resolve(notify(
    userId,
    "xp_award",
    `+${amount} XP · ${XP_LABELS[input.source] ?? "Nexora"}`,
    `You earned ${amount} XP for ${XP_LABELS[input.source] ?? "learning"}. Total now ${user.totalXp + amount} XP.`,
    { link: "/rewards", entityType: "xp", entityId: input.sourceRef },
    `xp:${input.source}:${input.sourceRef}`,
  )).catch(() => undefined);

  const afterXp = user.totalXp + amount;
  const afterLevel = levelForXpWithThresholds(afterXp, settings.levelThresholds).level;
  if (afterLevel > beforeLevel) {
    await LevelHistory.create({ user: new Types.ObjectId(userId), fromLevel: beforeLevel, toLevel: afterLevel, xpAtChange: afterXp });
    void notify(userId, "community_update", `Level up! You are now level ${afterLevel}`, `You reached ${levelForXpWithThresholds(afterXp, settings.levelThresholds).name}. Keep learning to climb higher.`, { link: "/profile", entityType: "level", entityId: String(afterLevel) });
  }
  return amount;
}

export async function levelProgress(userId: string) {
  const user = await User.findById(userId).select("totalXp").lean();
  if (!user) throw Object.assign(new Error("User not found"), { status: 404 });
  const settings = await getSettings();
  const current = levelForXpWithThresholds(user.totalXp, settings.levelThresholds);
  const next = nextLevelThreshold(user.totalXp, settings.levelThresholds);
  const base = current.xpRequired;
  const span = next ? next.xpRequired - base : 1;
  return {
    level: current.level, name: current.name, xp: user.totalXp,
    nextLevel: next ? { level: next.level, name: next.name, xpRequired: next.xpRequired } : null,
    progressPercent: next ? Math.min(100, Math.round(((user.totalXp - base) / span) * 100)) : 100,
  };
}

export async function myXpHistory(userId: string, limit = 30) {
  return XpTransaction.find({ user: userId }).sort({ createdAt: -1 }).limit(limit).lean();
}

export async function myLevelHistory(userId: string) {
  return LevelHistory.find({ user: userId }).sort({ createdAt: -1 }).limit(50).lean();
}

/** Weekly + monthly competition points are separate from lifetime XP (kept in the ledger). */
export async function myCompetitionPoints(userId: string) {
  const now = new Date();
  const [weekly, monthly] = await Promise.all([
    XpTransaction.aggregate([{ $match: { user: new Types.ObjectId(userId), weekKey: weekKeyFor(now) } }, { $group: { _id: null, total: { $sum: "$amount" } } }]),
    XpTransaction.aggregate([{ $match: { user: new Types.ObjectId(userId), monthKey: monthKeyFor(now) } }, { $group: { _id: null, total: { $sum: "$amount" } } }]),
  ]);
  return { weekly: weekly[0]?.total ?? 0, monthly: monthly[0]?.total ?? 0, weekKey: weekKeyFor(now), monthKey: monthKeyFor(now) };
}

/**
 * Daily login reward. Exactly one claim per local day thanks to the dedupe key,
 * so a refresh loop can never farm it.
 */
export async function dailyLoginReward(userId: string, timeZone = "UTC") {
  const dayKey = localDayKeyFor(new Date(), timeZone);
  const awarded = await awardXp(userId, { source: "daily_login", sourceRef: `daily:${dayKey}` });
  return { dayKey, xpAwarded: awarded };
}

/**
 * Small XP for studying with the AI tutor. Capped per day by the XP rule so a
 * student cannot grind the tutor for unlimited levels.
 */
export async function tutorChatReward(userId: string, messageId: string) {
  return awardXp(userId, { source: "tutor_chat", sourceRef: `tutor:${messageId}` });
}

function localDayKeyFor(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? "01";
  return `${value("year")}-${value("month")}-${value("day")}`;
}
