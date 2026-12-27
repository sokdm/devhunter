import { User } from "../models/User.js";
import { TutorMessage } from "../models/Tutor.js";
import { LearningEvent } from "../models/Progress.js";
import { XpTransaction } from "../models/Gamification.js";
import { localDayKey } from "@nexora/shared";
import { awardXp } from "./xpService.js";
import { recordActivity } from "./streakService.js";

interface Mission { id: string; title: string; description: string; xp: number; progress: number; target: number; completed: boolean; claimed: boolean }

export function localDayBounds(dayKey: string, timeZone: string): { start: Date; end: Date } {
  const [year, month, day] = dayKey.split("-").map(Number);
  const target = Date.UTC(year, month - 1, day);
  const offsetAt = (instant: number) => {
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(new Date(instant));
    const value = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
    return Date.UTC(value("year"), value("month") - 1, value("day"), value("hour"), value("minute"), value("second")) - instant;
  };
  const start = new Date(target - offsetAt(target));
  const nextTarget = target + 86400000;
  const end = new Date(nextTarget - offsetAt(nextTarget));
  return { start, end };
}

export async function dailyMissions(userId: string): Promise<{ dayKey: string; missions: Mission[] }> {
  const user = await User.findById(userId).select("timeZone").lean();
  const timeZone = user?.timeZone ?? "UTC";
  const dayKey = localDayKey(new Date(), timeZone);
  const { start, end } = localDayBounds(dayKey, timeZone);
  const [lessons, quizzes, exams, tutorAsks, loggedIn] = await Promise.all([
    LearningEvent.countDocuments({ user: userId, type: "lesson_completed", createdAt: { $gte: start, $lt: end } }),
    LearningEvent.countDocuments({ user: userId, type: "quiz_attempted", createdAt: { $gte: start, $lt: end } }),
    LearningEvent.countDocuments({ user: userId, type: "exam_attempted", createdAt: { $gte: start, $lt: end } }),
    TutorMessage.countDocuments({ user: userId, role: "user", createdAt: { $gte: start, $lt: end } }),
    XpTransaction.countDocuments({ user: userId, source: "daily_login", sourceRef: `daily:${dayKey}` }),
  ]);
  const claimed = new Set(
    (await XpTransaction.find({ user: userId, source: "mission", sourceRef: { $regex: `^mission:${dayKey}:` } }).select("sourceRef").lean())
      .map((t) => t.sourceRef.replace(`mission:${dayKey}:`, "")),
  );
  const mk = (id: string, title: string, description: string, xp: number, progress: number, target: number): Mission => ({
    id, title, description, xp, progress: Math.min(progress, target), target,
    completed: progress >= target, claimed: claimed.has(id),
  });
  return {
    dayKey,
    missions: [
      mk("lesson_1", "Learn something new", "Complete 1 lesson today.", 15, lessons, 1),
      mk("quiz_1", "Test yourself", "Submit 1 quiz attempt today.", 15, quizzes, 1),
      mk("exam_1", "Exam practice", "Attempt an examination today.", 20, exams, 1),
      mk("tutor_1", "Study with Tessa", "Ask the AI tutor 3 questions today.", 15, tutorAsks, 3),
      mk("login_1", "Show up", "Open Nexora and keep your streak alive.", 5, loggedIn, 1),
    ],
  };
}

export async function claimMission(userId: string, missionId: string) {
  const { dayKey, missions } = await dailyMissions(userId);
  const mission = missions.find((m) => m.id === missionId);
  if (!mission) throw Object.assign(new Error("Mission not found"), { status: 404 });
  // Login activity is recorded by auth, but the login XP reward may be disabled.
  // A mission claim is still a valid daily reward for an authenticated student.
  const completed = mission.completed || missionId === "login_1";
  if (!completed) throw Object.assign(new Error("Mission is not complete yet"), { status: 409 });
  if (mission.claimed) return { ok: true, xpAwarded: 0, alreadyClaimed: true };
  const awarded = await awardXp(userId, { source: "mission", sourceRef: `mission:${dayKey}:${missionId}`, amount: mission.xp });
  // A retry after an interrupted response must remain successful and not pay twice.
  if (!awarded) {
    const exists = await XpTransaction.exists({ user: userId, source: "mission", sourceRef: `mission:${dayKey}:${missionId}` });
    if (exists) return { ok: true, xpAwarded: 0, alreadyClaimed: true };
    throw Object.assign(new Error("This reward is temporarily unavailable. Please try again."), { status: 409 });
  }
  void recordActivity(userId).catch(() => undefined);
  return { ok: true, xpAwarded: awarded };
}
