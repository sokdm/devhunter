import mongoose, { Schema, type Model, type Types } from "mongoose";
export interface IProgress {
  _id: Types.ObjectId; user: Types.ObjectId; course: Types.ObjectId; lesson: Types.ObjectId;
  status: "not_started" | "in_progress" | "completed"; bookmarked: boolean; timeSpentSeconds: number;
  startedAt?: Date; completedAt?: Date; awardedXp?: boolean; createdAt?: Date; updatedAt?: Date;
}
const schema = new Schema<IProgress>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    course: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    lesson: { type: Schema.Types.ObjectId, ref: "Lesson", required: true, index: true },
    status: { type: String, enum: ["not_started", "in_progress", "completed"], default: "not_started" },
    bookmarked: { type: Boolean, default: false }, awardedXp: { type: Boolean, default: false }, timeSpentSeconds: { type: Number, default: 0 },
    startedAt: { type: Date }, completedAt: { type: Date },
  },
  { timestamps: true, versionKey: false },
);
schema.index({ user: 1, lesson: 1 }, { unique: true });
export const Progress = (mongoose.models.Progress as Model<IProgress>) ?? mongoose.model<IProgress>("Progress", schema);

export interface ILearningEvent { _id: Types.ObjectId; user: Types.ObjectId; type: string; subject?: string; topic?: string; course?: Types.ObjectId; lesson?: Types.ObjectId; quiz?: Types.ObjectId; exam?: Types.ObjectId; correct?: number; total?: number; timeSpentSeconds?: number; xpAwarded?: number; createdAt?: Date }
const eventSchema = new Schema<ILearningEvent>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: { type: String, enum: ["lesson_started", "lesson_completed", "quiz_attempted", "exam_attempted", "tutor_message"], required: true },
    subject: { type: String }, topic: { type: String },
    course: { type: Schema.Types.ObjectId, ref: "Course" }, lesson: { type: Schema.Types.ObjectId, ref: "Lesson" },
    quiz: { type: Schema.Types.ObjectId, ref: "Quiz" }, exam: { type: Schema.Types.ObjectId, ref: "Exam" },
    correct: { type: Number }, total: { type: Number }, timeSpentSeconds: { type: Number }, xpAwarded: { type: Number },
  },
  { timestamps: true, versionKey: false },
);
eventSchema.index({ user: 1, createdAt: -1 });
export const LearningEvent = (mongoose.models.LearningEvent as Model<ILearningEvent>) ?? mongoose.model<ILearningEvent>("LearningEvent", eventSchema);

export async function recordEvent(input: Omit<ILearningEvent, "_id" | "createdAt">) {
  return LearningEvent.create(input);
}
