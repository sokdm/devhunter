import mongoose, { Schema, type Model, type Types } from "mongoose";
import type { AileBlock, QuizGrade } from "@nexora/shared";

/**
 * Persistence for the Adaptive Interactive Learning Engine (AILE).
 *
 * These collections sit *alongside* the existing tutor, lesson, quiz and
 * progress models rather than replacing them:
 *  - TutorLesson        saved structured AI lessons (server keeps quiz answers)
 *  - TutorLessonAttempt quiz submissions for lesson knowledge checks
 *  - TutorDailyCounter  plan-scoped daily allowances for visual lessons/quizzes
 *  - TutorAttachment    files a student attaches to a question
 *
 * Learning activity is still recorded through the shared LearningEvent model,
 * so the analytics, streaks and recommendations features keep working.
 */

export interface ITutorLesson {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  conversation: Types.ObjectId;
  title: string;
  subject?: string;
  level: string;
  mode: string;
  schemaVersion: number;
  blocks: AileBlock[];
  plainText: string;
  followUps: string[];
  model?: string;
  degraded: boolean;
  saved: boolean;
  bookmarked: boolean;
  completed: boolean;
  completedBlocks: number[];
  quizScore?: number;
  plan: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const lessonSchema = new Schema<ITutorLesson>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    conversation: { type: Schema.Types.ObjectId, ref: "TutorConversation", required: true, index: true },
    title: { type: String, required: true, maxlength: 200 },
    subject: { type: String, maxlength: 80 },
    level: { type: String, default: "standard" },
    mode: { type: String, default: "general" },
    schemaVersion: { type: Number, default: 1 },
    // @ts-expect-error Mongoose Mixed arrays need a runtime-only definition
    blocks: { type: [Schema.Types.Mixed], default: [] },
    plainText: { type: String, default: "", maxlength: 60000 },
    followUps: { type: [String], default: [] },
    model: { type: String },
    degraded: { type: Boolean, default: false },
    saved: { type: Boolean, default: true },
    bookmarked: { type: Boolean, default: false },
    completed: { type: Boolean, default: false },
    completedBlocks: { type: [Number], default: [] },
    quizScore: { type: Number, min: 0, max: 100 },
    plan: { type: String, default: "free" },
  },
  { timestamps: true, versionKey: false },
);
lessonSchema.index({ user: 1, createdAt: -1 });
lessonSchema.index({ user: 1, bookmarked: 1 });
export const TutorLesson = (mongoose.models.TutorLesson as Model<ITutorLesson>) ?? mongoose.model<ITutorLesson>("TutorLesson", lessonSchema);

export interface ITutorLessonAttempt {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  lesson: Types.ObjectId;
  quizTitle: string;
  answers: Record<string, unknown>;
  results: QuizGrade["results"];
  percentage: number;
  correctCount: number;
  total: number;
  passed: boolean;
  attempt: number;
  createdAt?: Date;
}

const attemptSchema = new Schema<ITutorLessonAttempt>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    lesson: { type: Schema.Types.ObjectId, ref: "TutorLesson", required: true, index: true },
    quizTitle: { type: String, default: "Knowledge check" },
    answers: { type: Schema.Types.Mixed, default: {} },
    // @ts-expect-error Mongoose Mixed arrays need a runtime-only definition
    results: { type: [Schema.Types.Mixed], default: [] },
    percentage: { type: Number, default: 0 },
    correctCount: { type: Number, default: 0 },
    total: { type: Number, default: 0 },
    passed: { type: Boolean, default: false },
    attempt: { type: Number, default: 1 },
  },
  { timestamps: true, versionKey: false },
);
attemptSchema.index({ user: 1, lesson: 1, createdAt: -1 });
export const TutorLessonAttempt = (mongoose.models.TutorLessonAttempt as Model<ITutorLessonAttempt>) ?? mongoose.model<ITutorLessonAttempt>("TutorLessonAttempt", attemptSchema);

export interface ITutorDailyCounter {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  day: string;
  visualLessons: number;
  quizSubmissions: number;
  /** Deep-reasoning explanations used inside the current reasoning window. */
  reasoning: number;
  /** AI quiz builds started today (the metered, expensive quiz-lab action). */
  quizGenerations: number;
}

const counterSchema = new Schema<ITutorDailyCounter>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    day: { type: String, required: true },
    visualLessons: { type: Number, default: 0 },
    quizSubmissions: { type: Number, default: 0 },
    reasoning: { type: Number, default: 0 },
    quizGenerations: { type: Number, default: 0 },
  },
  { timestamps: true, versionKey: false },
);
counterSchema.index({ user: 1, day: 1 }, { unique: true });
export const TutorDailyCounter = (mongoose.models.TutorDailyCounter as Model<ITutorDailyCounter>) ?? mongoose.model<ITutorDailyCounter>("TutorDailyCounter", counterSchema);

export interface ITutorAttachment {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  conversation?: Types.ObjectId;
  name: string;
  kind: "image" | "text";
  mime: string;
  size: number;
  text?: string;
  dataUrl?: string;
  createdAt?: Date;
}

const attachmentSchema = new Schema<ITutorAttachment>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    conversation: { type: Schema.Types.ObjectId, ref: "TutorConversation", index: true },
    name: { type: String, required: true, maxlength: 200 },
    kind: { type: String, enum: ["image", "text"], required: true },
    mime: { type: String, required: true, maxlength: 120 },
    size: { type: Number, required: true },
    text: { type: String, maxlength: 20000 },
    dataUrl: { type: String, maxlength: 4_000_000 },
  },
  { timestamps: true, versionKey: false },
);
attachmentSchema.index({ user: 1, createdAt: -1 });
export const TutorAttachment = (mongoose.models.TutorAttachment as Model<ITutorAttachment>) ?? mongoose.model<ITutorAttachment>("TutorAttachment", attachmentSchema);
