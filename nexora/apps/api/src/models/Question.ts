import mongoose, { Schema, type Model, type Types } from "mongoose";
export interface IQuestion {
  _id: Types.ObjectId; type: string; subject: string; topic: string; difficulty: string; stem: string;
  options: string[]; correctAnswer: string | string[]; explanation?: string; marks: number;
  lesson?: Types.ObjectId; status: "draft" | "published"; source: "human" | "ai";
  reviewedBy?: Types.ObjectId; reviewedAt?: Date; createdBy?: Types.ObjectId;
  createdAt?: Date; updatedAt?: Date;
}
const schema = new Schema<IQuestion>(
  {
    type: { type: String, enum: ["multiple_choice", "true_false", "fill_blank", "matching", "written"], required: true, index: true },
    subject: { type: String, required: true, index: true }, topic: { type: String, required: true, index: true },
    difficulty: { type: String, enum: ["easy", "medium", "hard"], default: "medium", index: true },
    stem: { type: String, required: true, maxlength: 2000 },
    options: { type: [String], default: [] },
    correctAnswer: { type: Schema.Types.Mixed, required: true },
    explanation: { type: String, maxlength: 2000 }, marks: { type: Number, default: 1, min: 1 },
    lesson: { type: Schema.Types.ObjectId, ref: "Lesson" },
    status: { type: String, enum: ["draft", "published"], default: "draft", index: true },
    source: { type: String, enum: ["human", "ai"], default: "human" },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User" }, reviewedAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true, versionKey: false },
);
export const Question = (mongoose.models.Question as Model<IQuestion>) ?? mongoose.model<IQuestion>("Question", schema);
