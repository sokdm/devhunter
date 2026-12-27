import mongoose, { Schema, type Model, type Types } from "mongoose";
export interface IQuestion {
  _id: Types.ObjectId; type: string; subject: string; topic: string; difficulty: string; stem: string;
  options: string[]; correctAnswer: string | string[]; explanation?: string; marks: number;
  lesson?: Types.ObjectId; status: "draft" | "published" | "flagged" | "rejected"; source: "human" | "ai";
  /** Class/level the question was written for ("SS2", "Year 1", …). */
  classLevel?: string;
  /** Dedupe key: same subject+topic+stem is only ever stored once. */
  fingerprint?: string;
  quality?: { score: number; checks: string[]; flags: string[]; verifiedBy?: string };
  aiModel?: string;
  /** How often the question was served and how often it was answered correctly. */
  served?: number; correctServed?: number;
  reviewedBy?: Types.ObjectId; reviewedAt?: Date; createdBy?: Types.ObjectId;
  createdAt?: Date; updatedAt?: Date;
}
/** Quality gate result: deterministic checks plus the verifier model's verdict. */
const qualitySchema = new Schema(
  { score: { type: Number, default: 0, min: 0, max: 100 }, checks: { type: [String], default: [] }, flags: { type: [String], default: [] }, verifiedBy: { type: String } },
  { _id: false },
);

const schema = new Schema<IQuestion>(
  {
    type: { type: String, enum: ["multiple_choice", "true_false", "multi_select", "fill_blank", "matching", "written"], required: true, index: true },
    subject: { type: String, required: true, index: true }, topic: { type: String, required: true, index: true },
    difficulty: { type: String, enum: ["easy", "medium", "hard"], default: "medium", index: true },
    stem: { type: String, required: true, maxlength: 2000 },
    options: { type: [String], default: [] },
    correctAnswer: { type: Schema.Types.Mixed, required: true },
    explanation: { type: String, maxlength: 2000 }, marks: { type: Number, default: 1, min: 1 },
    lesson: { type: Schema.Types.ObjectId, ref: "Lesson" },
    status: { type: String, enum: ["draft", "published", "flagged", "rejected"], default: "draft", index: true },
    classLevel: { type: String, trim: true, maxlength: 40, index: true },
    fingerprint: { type: String, index: true },
    quality: { type: qualitySchema, default: undefined },
    aiModel: { type: String },
    served: { type: Number, default: 0, min: 0 },
    correctServed: { type: Number, default: 0, min: 0 },
    source: { type: String, enum: ["human", "ai"], default: "human" },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User" }, reviewedAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true, versionKey: false },
);
// One copy of a question per class/level, subject, topic and stem.
schema.index({ fingerprint: 1 }, { unique: true, sparse: true });
schema.index({ subject: 1, topic: 1, difficulty: 1, status: 1 });
schema.index({ classLevel: 1, subject: 1, topic: 1, status: 1 });
const Question = (mongoose.models.Question as Model<IQuestion>) ?? mongoose.model<IQuestion>("Question", schema);
export { Question };
