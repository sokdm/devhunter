import { FALLBACK_CATALOG, levelForXp, type DashboardData } from "@nexora/shared";
import { Course } from "../models/Course.js";
import { Competition } from "../models/Competition.js";
import { User } from "../models/User.js";
import { getDailyExperience, getAdaptiveRecommendations } from "./learningService.js";

export async function getDashboard(userId: string): Promise<DashboardData> {
  const user = await User.findById(userId).lean();
  if (!user) throw new Error("User not found");
  const level = levelForXp(user.totalXp ?? 0);
  const next = levelForXp(Number.MAX_SAFE_INTEGER);
  // Rank among students only: staff accounts are not competitors.
  const higher = await User.countDocuments({ totalXp: { $gt: user.totalXp ?? 0 }, role: { $nin: ["admin", "super_admin"] } });
  const rank = higher === 0 && (user.totalXp ?? 0) === 0 ? null : higher + 1;

  const courses = await Course.find({ isPublished: true }).sort({ createdAt: -1 }).limit(4).lean();
  const competitions = await Competition.find({ status: "upcoming" }).sort({ startsAt: 1 }).limit(3).lean();
  const usingFallback = courses.length === 0;

  const daily = await getDailyExperience(userId).catch(() => null);
  const recommendations = await getAdaptiveRecommendations(userId).catch(() => []);

  return {
    greetingName: user.displayName,
    level: level.level,
    levelName: level.name,
    totalXp: user.totalXp ?? 0,
    xpToNextLevel: next.xpRequired > level.xpRequired ? next.xpRequired - level.xpRequired : 0,
    currentStreak: user.currentStreak ?? 0,
    weeklyRank: rank,
    lifetimeRank: rank,
    dailyMissions: daily?.missions ?? [
      { id: "mission-1", title: "Complete one lesson", xpReward: 20, done: false },
      { id: "mission-2", title: "Score 80% or more on a quiz", xpReward: 30, done: false },
      { id: "mission-3", title: "Visit the community today", xpReward: 10, done: false },
    ],
    recommendedLessons: usingFallback
      ? FALLBACK_CATALOG.courses.map((c) => ({ id: c.id, title: c.title, subject: c.subject, xpReward: c.xpReward, lessons: c.lessons }))
      : courses.map((c) => ({ id: String(c._id), title: c.title, subject: c.subject, xpReward: c.xpReward ?? 0, lessons: c.lessonCount ?? 0 })),
    recentAchievements: [],
    upcomingCompetitions: competitions.length
      ? competitions.map((c) => ({ id: String(c._id), title: c.title, subject: c.subject, startsInDays: Math.max(0, Math.ceil((c.startsAt.getTime() - Date.now()) / 86400000)), format: c.format ?? "Global leaderboard" }))
      : FALLBACK_CATALOG.competitions.map((c) => ({ ...c })),
    source: usingFallback ? "demo" : "database",
    dailyGoal: daily?.dailyGoal,
    revisionReminders: recommendations.filter((r) => r.kind === "revision" || r.kind === "practice").map((r) => ({ id: r.title, title: r.title, subject: r.subject ?? "", reason: r.reason })),
    continueLearning: daily?.continueLearning ?? null,
  };
}
