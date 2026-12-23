import { Types } from "mongoose";
import { Tournament, TournamentEntry } from "../models/Gamification.js";
import { Question } from "../models/Question.js";
import { User } from "../models/User.js";
import { markAnswers, scoreFromResults, canTransitionTournament, isTournamentEligible, levelForXp, type TournamentStatus } from "@nexora/shared";
import { awardXp } from "./xpService.js";
import { recordActivity } from "./streakService.js";
import { checkAchievements } from "./achievementService.js";
import { notify } from "./notificationService.js";

export async function createTournament(me: { _id: Types.ObjectId }, data: any) {
  const tournament = await Tournament.create({
    ...data,
    registrationStartsAt: new Date(data.registrationStartsAt), registrationEndsAt: new Date(data.registrationEndsAt),
    startsAt: new Date(data.startsAt), endsAt: new Date(data.endsAt),
    questionIds: data.questionIds.map((q: string) => new Types.ObjectId(q)),
    status: "draft", createdBy: me._id,
  });
  return tournament;
}

export async function listTournaments(status?: string) {
  return Tournament.find(status ? { status } : {}).sort({ startsAt: -1 }).limit(50).lean();
}

export async function getTournament(id: string) {
  const t = await Tournament.findById(id);
  if (!t) throw Object.assign(new Error("Tournament not found"), { status: 404 });
  const count = await TournamentEntry.countDocuments({ tournament: id });
  return { ...t.toObject(), participantCount: count };
}

export async function transitionTournament(me: { _id: Types.ObjectId }, id: string, to: TournamentStatus) {
  const t = await Tournament.findById(id);
  if (!t) throw Object.assign(new Error("Tournament not found"), { status: 404 });
  if (!canTransitionTournament(t.status as TournamentStatus, to)) {
    throw Object.assign(new Error(`Cannot move a tournament from ${t.status} to ${to}`), { status: 409 });
  }
  t.status = to;
  await t.save();
  return t;
}

export async function registerForTournament(userId: string, id: string) {
  const t = await Tournament.findById(id);
  if (!t) throw Object.assign(new Error("Tournament not found"), { status: 404 });
  if (!["published", "registration"].includes(t.status)) throw Object.assign(new Error("Registration is not open for this tournament"), { status: 403 });
  const user = await User.findById(userId);
  if (!user || user.status !== "active") throw Object.assign(new Error("User not found"), { status: 404 });
  if (!isTournamentEligible(t.eligibility, { level: levelForXp(user.totalXp).level, country: user.country, emailVerified: user.emailVerified })) {
    throw Object.assign(new Error("You do not meet this tournament's eligibility requirements"), { status: 403 });
  }
  const count = await TournamentEntry.countDocuments({ tournament: id });
  if (count >= t.maxParticipants) throw Object.assign(new Error("This tournament is full"), { status: 409 });
  try {
    const entry = await TournamentEntry.create({ tournament: id, user: new Types.ObjectId(userId), status: "registered" });
    return entry;
  } catch (err: any) {
    if (err?.code === 11000) throw Object.assign(new Error("You are already registered"), { status: 409 });
    throw err;
  }
}

export async function tournamentPaper(id: string, userId: string) {
  const t = await Tournament.findById(id);
  if (!t) throw Object.assign(new Error("Tournament not found"), { status: 404 });
  if (!["active", "registration"].includes(t.status)) throw Object.assign(new Error("This tournament is not active yet"), { status: 403 });
  const entry = await TournamentEntry.findOne({ tournament: id, user: userId });
  if (!entry) throw Object.assign(new Error("Register first"), { status: 403 });
  const questions = await Question.find({ _id: { $in: t.questionIds }, status: "published" }).lean();
  // Never leak correct answers to the client.
  return {
    tournament: { id: String(t._id), name: t.name, subject: t.subject, timeLimitSeconds: t.timeLimitSeconds, passMark: t.passMark, endsAt: t.endsAt },
    questions: questions.map((q) => ({ id: String(q._id), type: q.type, subject: q.subject, topic: q.topic, difficulty: q.difficulty, stem: q.stem, options: q.options, marks: q.marks })),
  };
}

export async function submitTournamentAnswers(userId: string, id: string, answers: Record<string, unknown>, timeSpentSeconds?: number) {
  const t = await Tournament.findById(id);
  if (!t) throw Object.assign(new Error("Tournament not found"), { status: 404 });
  const entry = await TournamentEntry.findOne({ tournament: id, user: userId });
  if (!entry) throw Object.assign(new Error("Register first"), { status: 403 });
  if (entry.status === "completed") return entry; // idempotent
  const questions = await Question.find({ _id: { $in: t.questionIds }, status: "published" }).lean();
  const results = markAnswers(questions as any, answers);
  const { earned, total, percentage } = scoreFromResults(results);
  entry.status = "completed";
  entry.score = earned; entry.correct = results.filter((r: any) => r.correct).length; entry.total = total;
  entry.percentage = percentage; entry.timeSpentSeconds = timeSpentSeconds ?? 0; entry.submittedAt = new Date();
  await entry.save();
  const awarded = await awardXp(userId, { source: "tournament", sourceRef: `tournament:${id}:${userId}`, amount: percentage >= (t.passMark ?? 50) ? 100 : 25, subject: t.subject });
  if (awarded) {
    void recordActivity(userId).catch(() => undefined);
    void checkAchievements(userId, { tournamentsPlayed: await TournamentEntry.countDocuments({ user: userId, status: "completed" }) }).catch(() => undefined);
  }
  return entry;
}

export async function finalizeTournamentResults(me: { _id: Types.ObjectId }, id: string) {
  const t = await Tournament.findById(id);
  if (!t) throw Object.assign(new Error("Tournament not found"), { status: 404 });
  if (!["active", "completed"].includes(t.status)) throw Object.assign(new Error("Tournament must be active or completed to finalize results"), { status: 409 });
  const entries = await TournamentEntry.find({ tournament: id, status: "completed" }).sort({ percentage: -1, timeSpentSeconds: 1 }).lean();
  for (const [i, e] of entries.entries()) {
    await TournamentEntry.updateOne({ _id: e._id }, { $set: { rank: i + 1 } });
  }
  t.status = "completed";
  await t.save();
  return { ranked: entries.length, top: entries.slice(0, 3).map((e) => ({ user: String(e.user), rank: entries.indexOf(e) + 1, percentage: e.percentage })) };
}

export async function issueTournamentRewards(me: { _id: Types.ObjectId }, id: string) {
  const t = await Tournament.findById(id);
  if (!t) throw Object.assign(new Error("Tournament not found"), { status: 404 });
  if (t.status !== "results_verification") throw Object.assign(new Error("Move the tournament to results verification first"), { status: 409 });
  const { Reward } = await import("../models/Gamification.js");
  const entries = await TournamentEntry.find({ tournament: id, status: "completed", rank: { $in: [1, 2, 3] } }).lean();
  for (const e of entries) {
    await Reward.findOneAndUpdate(
      { user: e.user, sourceType: "tournament", sourceId: id, placement: e.rank },
      { $setOnInsert: { user: e.user, sourceType: "tournament", sourceId: id, placement: e.rank, status: "pending_verification" } },
      { upsert: true, new: true },
    );
    void notify(String(e.user), "community_update", `Tournament reward pending: #${e.rank} in ${t.name}`, "An administrator will verify and approve your reward.", { link: "/rewards", entityType: "tournament", entityId: id });
  }
  t.status = "rewards_issued";
  await t.save();
  return { issued: entries.length };
}

export async function myTournamentEntries(userId: string) {
  return TournamentEntry.find({ user: userId }).populate("tournament", "name subject category status startsAt endsAt").sort({ createdAt: -1 }).limit(30).lean();
}
