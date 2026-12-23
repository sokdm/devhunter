import mongoose, { Schema, type Model, type Types } from "mongoose";
export interface IMarked { questionIndex: number; correct: boolean | null; marksAwarded: number; maxMarks: number; explanation?: string }
export interface IQuizAttempt {
  _id: Types.ObjectId; user: Types.ObjectId; quiz: Types.ObjectId; questionIds: Types.ObjectId[];
  answers: Record<string, unknown>; results: IMarked[]; score: number; maxScore: number; percentage: number;
  passed: boolean; status: "in_progress" | "submitted" | "expired"; startedAt: Date; deadline?: Date;
  submittedAt?: Date; timeSpentSeconds: number; awardedXp: number; createdAt?: Date; updatedAt?: Date;
}
const schema = new Schema<IQuizAttempt>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    quiz: { type: Schema.Types.ObjectId, ref: "Quiz", required: true, index: true },
    questionIds: { type: [Schema.Types.ObjectId], ref: "Question", default: [] },
    answers: { type: Schema.Types.Mixed, default: {} },
    // @ts-expect-error Mongoose Mixed arrays need a runtime-only definition
    results: { type: [Schema.Types.Mixed], default: [] },
    score: { type: Number, default: 0 }, maxScore: { type: Number, default: 0 }, percentage: { type: Number, default: 0 },
    passed: { type: Boolean, default: false },
    status: { type: String, enum: ["in_progress", "submitted", "expired"], default: "in_progress" },
    startedAt: { type: Date, default: Date.now }, deadline: { type: Date }, submittedAt: { type: Date },
    timeSpentSeconds: { type: Number, default: 0 }, awardedXp: { type: Number, default: 0 },
  },
  { timestamps: true, versionKey: false },
);
export const QuizAttempt = (mongoose.models.QuizAttempt as Model<IQuizAttempt>) ?? mongoose.model<IQuizAttempt>("QuizAttempt", schema);
