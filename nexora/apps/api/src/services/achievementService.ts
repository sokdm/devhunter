import { Types } from "mongoose";
import { Achievement, UserAchievement } from "../models/Gamification.js";
import { ACHIEVEMENT_CATALOG, evaluateCondition, type AchievementDef } from "@nexora/shared";
import { notify } from "./notificationService.js";

export async function seedAchievements() {
  for (const def of ACHIEVEMENT_CATALOG) {
    await Achievement.updateOne({ key: def.key }, { $setOnInsert: def }, { upsert: true });
  }
}

async function loadDefs(): Promise<AchievementDef[]> {
  const docs = await Achievement.find({ isActive: true }).lean();
  if (!docs.length) return ACHIEVEMENT_CATALOG.filter((d) => d.isActive);
  return docs.map((d: any) => ({ ...d, condition: d.condition }));
}

export async function awardBadge(userId: string, badgeKey: string, source: "earned" | "awarded" = "earned", awardedBy?: string) {
  const def = await Achievement.findOne({ key: badgeKey }).lean();
  if (!def) throw Object.assign(new Error("Unknown badge"), { status: 400 });
  try {
    const created = await UserAchievement.create({ user: userId, badgeKey, source, awardedBy: awardedBy ? new Types.ObjectId(awardedBy) : undefined, unlockedAt: new Date() });
    void notify(userId, "community_update", `Badge unlocked: ${def.name}`, def.description, { link: "/profile", entityType: "badge", entityId: badgeKey });
    return created;
  } catch (err: any) {
    if (err?.code === 11000) return null; // already owned — achievements are permanent
    throw err;
  }
}

/** Evaluate conditions against the given stat snapshot. Awards every newly earned badge once. */
export async function checkAchievements(userId: string, stats: Record<string, unknown>) {
  const defs = await loadDefs();
  const owned = new Set((await UserAchievement.find({ user: userId }).select("badgeKey").lean()).map((d) => d.badgeKey));
  for (const def of defs) {
    if (owned.has(def.key)) continue;
    if (evaluateCondition(def.condition, stats)) await awardBadge(userId, def.key);
  }
}

export async function myBadges(userId: string) {
  const owned = await UserAchievement.find({ user: userId }).sort({ unlockedAt: -1 }).lean();
  const defs = await Achievement.find({ key: { $in: owned.map((o) => o.badgeKey) } }).lean();
  return owned.map((o) => ({ ...o, definition: defs.find((d: any) => d.key === o.badgeKey) ?? null }));
}

export async function badgeCatalog() {
  const docs = await Achievement.find().sort({ category: 1, name: 1 }).lean();
  return docs.length ? docs : ACHIEVEMENT_CATALOG;
}
