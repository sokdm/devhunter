import mongoose, { Schema, type Model, type Types } from "mongoose";
import type { AchievementCondition, LeagueConfig, LevelThreshold, XpRule } from "@nexora/shared";

// ---------- Settings singleton ----------
export interface IGamificationSettings {
  _id: Types.ObjectId; key: string; xpRules: XpRule[]; levelThresholds: LevelThreshold[];
  leagueConfigs: LeagueConfig[]; weeklyResetDay: string; weeklyResetHourUtc: number;
  createdAt?: Date; updatedAt?: Date;
}
const settingsSchema = new Schema<IGamificationSettings>(
  {
    key: { type: String, default: "default", unique: true },
    // @ts-expect-error Mixed arrays are stored as plain documents
    xpRules: { type: [Schema.Types.Mixed], default: [] },
    // @ts-expect-error Mixed arrays are stored as plain documents
    levelThresholds: { type: [Schema.Types.Mixed], default: [] },
    // @ts-expect-error Mixed arrays are stored as plain documents
    leagueConfigs: { type: [Schema.Types.Mixed], default: [] },
    weeklyResetDay: { type: String, default: "monday" },
    weeklyResetHourUtc: { type: Number, default: 0 },
  },
  { timestamps: true, versionKey: false },
);
export const GamificationSettings: Model<IGamificationSettings> = (mongoose.models.GamificationSettings as Model<IGamificationSettings>) ?? mongoose.model<IGamificationSettings>("GamificationSettings", settingsSchema);

// ---------- XP ledger ----------
export interface IXpTransaction {
  _id: Types.ObjectId; user: Types.ObjectId; source: string; sourceRef: string;
  amount: number; subject?: string; weekKey: string; monthKey: string; createdAt?: Date; updatedAt?: Date;
}
const xpSchema = new Schema<IXpTransaction>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    source: { type: String, required: true, index: true },
    sourceRef: { type: String, required: true },
    amount: { type: Number, required: true },
    subject: { type: String },
    weekKey: { type: String, required: true, index: true },
    monthKey: { type: String, required: true, index: true },
  },
  { timestamps: true, versionKey: false },
);
xpSchema.index({ user: 1, source: 1, sourceRef: 1 }, { unique: true });
xpSchema.index({ weekKey: 1, user: 1 });
export const XpTransaction: Model<IXpTransaction> = (mongoose.models.XpTransaction as Model<IXpTransaction>) ?? mongoose.model<IXpTransaction>("XpTransaction", xpSchema);

// ---------- Levels ----------
export interface ILevelHistory {
  _id: Types.ObjectId; user: Types.ObjectId; fromLevel: number; toLevel: number; xpAtChange: number; createdAt?: Date; updatedAt?: Date;
}
const levelHistorySchema = new Schema<ILevelHistory>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    fromLevel: Number, toLevel: Number, xpAtChange: Number,
  },
  { timestamps: true, versionKey: false },
);
export const LevelHistory: Model<ILevelHistory> = (mongoose.models.LevelHistory as Model<ILevelHistory>) ?? mongoose.model<ILevelHistory>("LevelHistory", levelHistorySchema);

// ---------- Streaks ----------
export interface IStreak {
  _id: Types.ObjectId; user: Types.ObjectId; currentStreak: number; longestStreak: number;
  lastActiveDay: string; timeZone: string; history: string[]; createdAt?: Date; updatedAt?: Date;
}
const streakSchema = new Schema<IStreak>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
    currentStreak: { type: Number, default: 0 },
    longestStreak: { type: Number, default: 0 },
    lastActiveDay: { type: String, default: "" },
    timeZone: { type: String, default: "UTC" },
    history: { type: [String], default: [] },
  },
  { timestamps: true, versionKey: false },
);
export const Streak: Model<IStreak> = (mongoose.models.Streak as Model<IStreak>) ?? mongoose.model<IStreak>("Streak", streakSchema);

// ---------- Achievements ----------
export interface IAchievementDef {
  _id: Types.ObjectId; key: string; name: string; description: string; icon: string;
  category: string; rarity: string; condition: AchievementCondition; visibility: "public" | "private";
  isActive: boolean; createdAt?: Date; updatedAt?: Date;
}
const achievementSchema = new Schema<IAchievementDef>(
  {
    key: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, maxlength: 80 },
    description: { type: String, required: true, maxlength: 300 },
    icon: { type: String, default: "🏅" },
    category: { type: String, required: true },
    rarity: { type: String, default: "common" },
    condition: { type: Schema.Types.Mixed, required: true },
    visibility: { type: String, enum: ["public", "private"], default: "public" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false },
);
export const Achievement: Model<IAchievementDef> = (mongoose.models.Achievement as Model<IAchievementDef>) ?? mongoose.model<IAchievementDef>("Achievement", achievementSchema);

export interface IUserAchievement {
  _id: Types.ObjectId; user: Types.ObjectId; badgeKey: string; source: "earned" | "awarded";
  awardedBy?: Types.ObjectId; unlockedAt: Date; createdAt?: Date; updatedAt?: Date;
}
const userAchievementSchema = new Schema<IUserAchievement>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    badgeKey: { type: String, required: true, index: true },
    source: { type: String, enum: ["earned", "awarded"], default: "earned" },
    awardedBy: { type: Schema.Types.ObjectId, ref: "User" },
    unlockedAt: { type: Date, default: Date.now },
  },
  { timestamps: true, versionKey: false },
);
userAchievementSchema.index({ user: 1, badgeKey: 1 }, { unique: true });
export const UserAchievement: Model<IUserAchievement> = (mongoose.models.UserAchievement as Model<IUserAchievement>) ?? mongoose.model<IUserAchievement>("UserAchievement", userAchievementSchema);

// ---------- Leagues ----------
export interface ILeagueMembership {
  _id: Types.ObjectId; user: Types.ObjectId; league: string; joinedAt: Date;
  history: { league: string; from: Date; to?: Date; reason: string }[]; createdAt?: Date; updatedAt?: Date;
}
const leagueSchema = new Schema<ILeagueMembership>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
    league: { type: String, required: true, index: true },
    joinedAt: { type: Date, default: Date.now },
    // @ts-expect-error Mixed arrays are stored as plain documents
    history: { type: [Schema.Types.Mixed], default: [] },
  },
  { timestamps: true, versionKey: false },
);
export const LeagueMembership: Model<ILeagueMembership> = (mongoose.models.LeagueMembership as Model<ILeagueMembership>) ?? mongoose.model<ILeagueMembership>("LeagueMembership", leagueSchema);

// ---------- Weekly competitions ----------
export interface IWeeklyCompetition {
  _id: Types.ObjectId; weekKey: string; start: Date; end: Date;
  status: "active" | "finalized" | "archived";
  standings: { user: Types.ObjectId; score: number; lifetimeXp: number; streak: number; rank: number }[];
  winners: { rank: number; user: Types.ObjectId; badgeKey?: string; rewardId?: Types.ObjectId }[];
  finalizedAt?: Date; archivedAt?: Date; createdAt?: Date; updatedAt?: Date;
}
const weeklySchema = new Schema<IWeeklyCompetition>(
  {
    weekKey: { type: String, required: true, unique: true, index: true },
    start: Date, end: Date,
    status: { type: String, enum: ["active", "finalized", "archived"], default: "active", index: true },
    // @ts-expect-error Mixed arrays are stored as plain documents
    standings: { type: [Schema.Types.Mixed], default: [] },
    // @ts-expect-error Mixed arrays are stored as plain documents
    winners: { type: [Schema.Types.Mixed], default: [] },
    finalizedAt: Date, archivedAt: Date,
  },
  { timestamps: true, versionKey: false },
);
export const WeeklyCompetition: Model<IWeeklyCompetition> = (mongoose.models.WeeklyCompetition as Model<IWeeklyCompetition>) ?? mongoose.model<IWeeklyCompetition>("WeeklyCompetition", weeklySchema);

// ---------- Tournaments ----------
export interface ITournament {
  _id: Types.ObjectId; name: string; description: string; subject: string; category: string;
  registrationStartsAt: Date; registrationEndsAt: Date; startsAt: Date; endsAt: Date;
  eligibility: { minLevel?: number; countries: string[]; requiresVerifiedEmail: boolean };
  maxParticipants: number; questionIds: Types.ObjectId[]; timeLimitSeconds: number; passMark: number;
  status: string; createdBy: Types.ObjectId; createdAt?: Date; updatedAt?: Date;
}
const tournamentSchema = new Schema<ITournament>(
  {
    name: { type: String, required: true, maxlength: 120 },
    description: { type: String, maxlength: 1000, default: "" },
    subject: { type: String, default: "General", index: true },
    category: { type: String, default: "weekly", index: true },
    registrationStartsAt: Date, registrationEndsAt: Date, startsAt: Date, endsAt: Date,
    eligibility: { type: new Schema({ minLevel: Number, countries: { type: [String], default: [] }, requiresVerifiedEmail: { type: Boolean, default: false } }, { _id: false }), default: { countries: [], requiresVerifiedEmail: false } },
    maxParticipants: { type: Number, default: 200 },
    questionIds: { type: [Schema.Types.ObjectId], ref: "Question", default: [] },
    timeLimitSeconds: { type: Number, default: 600 },
    passMark: { type: Number, default: 50 },
    status: { type: String, default: "draft", index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true, versionKey: false },
);
export const Tournament: Model<ITournament> = (mongoose.models.Tournament as Model<ITournament>) ?? mongoose.model<ITournament>("Tournament", tournamentSchema);

export interface ITournamentEntry {
  _id: Types.ObjectId; tournament: Types.ObjectId; user: Types.ObjectId;
  status: "registered" | "completed" | "disqualified"; score: number; correct: number; total: number;
  percentage: number; rank?: number; timeSpentSeconds?: number; startedAt?: Date; submittedAt?: Date; createdAt?: Date; updatedAt?: Date;
}
const entrySchema = new Schema<ITournamentEntry>(
  {
    tournament: { type: Schema.Types.ObjectId, ref: "Tournament", required: true, index: true },
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    status: { type: String, enum: ["registered", "completed", "disqualified"], default: "registered" },
    score: { type: Number, default: 0 }, correct: { type: Number, default: 0 }, total: { type: Number, default: 0 },
    percentage: { type: Number, default: 0 }, rank: Number, timeSpentSeconds: Number, startedAt: Date, submittedAt: Date,
  },
  { timestamps: true, versionKey: false },
);
entrySchema.index({ tournament: 1, user: 1 }, { unique: true });
export const TournamentEntry: Model<ITournamentEntry> = (mongoose.models.TournamentEntry as Model<ITournamentEntry>) ?? mongoose.model<ITournamentEntry>("TournamentEntry", entrySchema);

// ---------- Prizes & rewards ----------
export interface IPrize {
  _id: Types.ObjectId; name: string; description: string; type: string; valueNote?: string;
  stock: number; eligibility: { minLevel?: number; countries: string[] }; status: "draft" | "active" | "retired";
  createdAt?: Date; updatedAt?: Date;
}
const prizeSchema = new Schema<IPrize>(
  {
    name: { type: String, required: true, maxlength: 100 },
    description: { type: String, maxlength: 500, default: "" },
    type: { type: String, required: true },
    valueNote: { type: String, maxlength: 200 },
    stock: { type: Number, default: 0 },
    eligibility: { type: new Schema({ minLevel: Number, countries: { type: [String], default: [] } }, { _id: false }), default: { countries: [] } },
    status: { type: String, enum: ["draft", "active", "retired"], default: "draft" },
  },
  { timestamps: true, versionKey: false },
);
export const Prize: Model<IPrize> = (mongoose.models.Prize as Model<IPrize>) ?? mongoose.model<IPrize>("Prize", prizeSchema);

export interface IReward {
  _id: Types.ObjectId; user: Types.ObjectId; prize?: Types.ObjectId; sourceType: "weekly" | "tournament" | "manual";
  sourceId: string; placement?: number; status: "pending_verification" | "approved" | "fulfilled" | "rejected" | "cancelled";
  verifiedBy?: Types.ObjectId; approvedBy?: Types.ObjectId; fulfilledAt?: Date; note?: string;
  createdAt?: Date; updatedAt?: Date;
}
const rewardSchema = new Schema<IReward>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    prize: { type: Schema.Types.ObjectId, ref: "Prize" },
    sourceType: { type: String, enum: ["weekly", "tournament", "manual"], required: true },
    sourceId: { type: String, required: true },
    placement: Number,
    status: { type: String, enum: ["pending_verification", "approved", "fulfilled", "rejected", "cancelled"], default: "pending_verification", index: true },
    verifiedBy: { type: Schema.Types.ObjectId, ref: "User" },
    approvedBy: { type: Schema.Types.ObjectId, ref: "User" },
    fulfilledAt: Date, note: { type: String, maxlength: 500 },
  },
  { timestamps: true, versionKey: false },
);
rewardSchema.index({ user: 1, sourceType: 1, sourceId: 1, placement: 1 }, { unique: true });
export const Reward: Model<IReward> = (mongoose.models.Reward as Model<IReward>) ?? mongoose.model<IReward>("Reward", rewardSchema);

// ---------- Announcements ----------
export interface IAnnouncement {
  _id: Types.ObjectId; title: string; body: string;
  audience: { type: "all" | "country" | "group" | "users"; country?: string; groupId?: string; userIds: string[] };
  scheduledAt?: Date; sentAt?: Date; status: "draft" | "scheduled" | "sent"; recipients: number;
  createdBy: Types.ObjectId; createdAt?: Date; updatedAt?: Date;
}
const announcementSchema = new Schema<IAnnouncement>(
  {
    title: { type: String, required: true, maxlength: 120 },
    body: { type: String, required: true, maxlength: 2000 },
    audience: { type: new Schema({ type: { type: String, default: "all" }, country: String, groupId: String, userIds: { type: [String], default: [] } }, { _id: false }), default: { type: "all", userIds: [] } },
    scheduledAt: Date, sentAt: Date,
    status: { type: String, enum: ["draft", "scheduled", "sent"], default: "draft", index: true },
    recipients: { type: Number, default: 0 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true, versionKey: false },
);
export const Announcement: Model<IAnnouncement> = (mongoose.models.Announcement as Model<IAnnouncement>) ?? mongoose.model<IAnnouncement>("Announcement", announcementSchema);

// ---------- Push subscriptions ----------
export interface IPushSubscription {
  _id: Types.ObjectId; user: Types.ObjectId; endpoint: string; keys: { p256dh: string; auth: string };
  createdAt?: Date; updatedAt?: Date;
}
const pushSchema = new Schema<IPushSubscription>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    endpoint: { type: String, required: true, unique: true },
    keys: { p256dh: String, auth: String },
  },
  { timestamps: true, versionKey: false },
);
export const PushSubscription: Model<IPushSubscription> = (mongoose.models.PushSubscription as Model<IPushSubscription>) ?? mongoose.model<IPushSubscription>("PushSubscription", pushSchema);

// ---------- Battle history ----------
export interface IBattleMatch {
  _id: Types.ObjectId; kind: "quick" | "scheduled" | "group"; subject: string;
  participants: { user: Types.ObjectId; team?: string; score: number; correct: number; disconnected?: boolean }[];
  winner?: Types.ObjectId; status: "in_progress" | "completed" | "forfeited"; startedAt: Date; endedAt?: Date;
  questionIds: Types.ObjectId[]; createdAt?: Date; updatedAt?: Date;
}
const battleSchema = new Schema<IBattleMatch>(
  {
    kind: { type: String, default: "quick" },
    subject: { type: String, default: "General" },
    // @ts-expect-error Mixed arrays are stored as plain documents
    participants: { type: [Schema.Types.Mixed], default: [] },
    winner: { type: Schema.Types.ObjectId, ref: "User" },
    status: { type: String, default: "in_progress" },
    startedAt: { type: Date, default: Date.now }, endedAt: Date,
    questionIds: { type: [Schema.Types.ObjectId], ref: "Question", default: [] },
  },
  { timestamps: true, versionKey: false },
);
export const BattleMatch: Model<IBattleMatch> = (mongoose.models.BattleMatch as Model<IBattleMatch>) ?? mongoose.model<IBattleMatch>("BattleMatch", battleSchema);
