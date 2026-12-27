import mongoose, { Schema, type Model, type Types } from "mongoose";
export interface IQuiz {
  _id: Types.ObjectId; title: string; description?: string; subject: string; topic?: string;
  course?: Types.ObjectId; lesson?: Types.ObjectId; group?: Types.ObjectId; type: string; timeLimitSeconds: number; passMark: number;
  selection: "all" | "random"; questionCount: number; difficulty?: string;
  status: "draft" | "published"; questionIds: Types.ObjectId[]; createdBy?: Types.ObjectId; generatedByAi?: boolean;
  /** "session" quizzes are a single student's generated run and stay private. */
  visibility?: "public" | "session";
  classLevel?: string;
  formats?: string[];
  secondsPerQuestion?: number;
  createdAt?: Date; updatedAt?: Date;
}
const schema = new Schema<IQuiz>(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 }, description: { type: String, maxlength: 1000 },
    subject: { type: String, required: true, index: true }, topic: { type: String, maxlength: 120 },
    course: { type: Schema.Types.ObjectId, ref: "Course" }, lesson: { type: Schema.Types.ObjectId, ref: "Lesson" }, group: { type: Schema.Types.ObjectId, ref: "Group", index: true },
    type: { type: String, enum: ["practice", "timed", "exam_prep"], default: "practice" },
    timeLimitSeconds: { type: Number, default: 0 }, passMark: { type: Number, default: 50 },
    selection: { type: String, enum: ["all", "random"], default: "all" }, questionCount: { type: Number, default: 10 },
    difficulty: { type: String, enum: ["easy", "medium", "hard"] },
    status: { type: String, enum: ["draft", "published"], default: "draft", index: true },
    questionIds: { type: [Schema.Types.ObjectId], ref: "Question", default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" }, generatedByAi: { type: Boolean, default: false },
    visibility: { type: String, enum: ["public", "session"], default: "public", index: true },
    classLevel: { type: String, trim: true, maxlength: 40 },
    formats: { type: [String], default: [] },
    secondsPerQuestion: { type: Number, default: 0 },
  },
  { timestamps: true, versionKey: false },
);
export const Quiz = (mongoose.models.Quiz as Model<IQuiz>) ?? mongoose.model<IQuiz>("Quiz", schema);
