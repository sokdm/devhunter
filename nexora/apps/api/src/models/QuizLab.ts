import mongoose, { Schema, type Model, type Types } from "mongoose";

/**
 * Quiz lab collections: per-topic performance, the daily challenge, and a small
 * ledger that keeps AI generation cheap and auditable (how often we generated,
 * which questions were served, and how much of it came from the bank).
 */

export interface IQuizTopicStat {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  subject: string;
  topic: string;
  classLevel?: string;
  attempts: number;
  correct: number;
  total: number;
  accuracy: number;
  lastAttemptedAt: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const topicStatSchema = new Schema<IQuizTopicStat>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    subject: { type: String, required: true, trim: true, maxlength: 60 },
    topic: { type: String, required: true, trim: true, maxlength: 120 },
    classLevel: { type: String, trim: true, maxlength: 40 },
    attempts: { type: Number, default: 0, min: 0 },
    correct: { type: Number, default: 0, min: 0 },
    total: { type: Number, default: 0, min: 0 },
    accuracy: { type: Number, default: 0, min: 0, max: 100 },
    lastAttemptedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true, versionKey: false },
);
topicStatSchema.index({ user: 1, subject: 1, topic: 1 }, { unique: true });
export const QuizTopicStat =
  (mongoose.models.QuizTopicStat as Model<IQuizTopicStat>) ?? mongoose.model<IQuizTopicStat>("QuizTopicStat", topicStatSchema);

export interface IQuizDailyChallenge {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  dayKey: string;
  quiz: Types.ObjectId;
  attempt?: Types.ObjectId;
  score: number;
  total: number;
  percentage: number;
  completedAt?: Date;
  awardedXp: number;
  createdAt?: Date;
  updatedAt?: Date;
}

const dailyChallengeSchema = new Schema<IQuizDailyChallenge>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    dayKey: { type: String, required: true, index: true },
    quiz: { type: Schema.Types.ObjectId, ref: "Quiz", required: true },
    attempt: { type: Schema.Types.ObjectId, ref: "QuizAttempt" },
    score: { type: Number, default: 0 },
    total: { type: Number, default: 0 },
    percentage: { type: Number, default: 0 },
    completedAt: { type: Date },
    awardedXp: { type: Number, default: 0 },
  },
  { timestamps: true, versionKey: false },
);
dailyChallengeSchema.index({ user: 1, dayKey: 1 }, { unique: true });
dailyChallengeSchema.index({ dayKey: 1, percentage: -1 });
export const QuizDailyChallenge =
  (mongoose.models.QuizDailyChallenge as Model<IQuizDailyChallenge>) ??
  mongoose.model<IQuizDailyChallenge>("QuizDailyChallenge", dailyChallengeSchema);

export interface IQuizGenerationLog {
  _id: Types.ObjectId;
  user?: Types.ObjectId;
  key: string;
  subject: string;
  topic: string;
  classLevel?: string;
  difficulty: string;
  requested: number;
  reused: number;
  generated: number;
  rejected: number;
  model?: string;
  durationMs: number;
  source: "student" | "daily" | "admin" | "prefetch";
  createdAt?: Date;
}

const generationLogSchema = new Schema<IQuizGenerationLog>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", index: true },
    key: { type: String, required: true, index: true },
    subject: { type: String, required: true },
    topic: { type: String, required: true },
    classLevel: { type: String },
    difficulty: { type: String, default: "medium" },
    requested: { type: Number, default: 0 },
    reused: { type: Number, default: 0 },
    generated: { type: Number, default: 0 },
    rejected: { type: Number, default: 0 },
    model: { type: String },
    durationMs: { type: Number, default: 0 },
    source: { type: String, enum: ["student", "daily", "admin", "prefetch"], default: "student" },
  },
  { timestamps: true, versionKey: false },
);
export const QuizGenerationLog =
  (mongoose.models.QuizGenerationLog as Model<IQuizGenerationLog>) ??
  mongoose.model<IQuizGenerationLog>("QuizGenerationLog", generationLogSchema);
