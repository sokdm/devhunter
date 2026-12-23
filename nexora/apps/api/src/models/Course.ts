import mongoose, { Schema, type Model, type Types } from "mongoose";
import { SUBJECTS } from "@nexora/shared";

export interface ICourse {
  _id: Types.ObjectId; slug: string; title: string; description?: string; subject: string;
  level: string; category: string; xpReward: number; isPublished: boolean; author?: Types.ObjectId; lessonCount: number;
  createdAt?: Date; updatedAt?: Date;
}
const courseSchema = new Schema<ICourse>(
  {
    slug: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 1000 },
    subject: { type: String, enum: SUBJECTS, required: true, index: true },
    category: { type: String, enum: ["academic", "programming", "technology", "business", "entrepreneurship", "languages", "professional_skills"], default: "academic", index: true },
    level: { type: String, enum: ["primary", "secondary", "high_school", "undergraduate", "postgraduate", "self_learner"], required: true },
    xpReward: { type: Number, default: 0, min: 0 },
    isPublished: { type: Boolean, default: false, index: true },
    author: { type: Schema.Types.ObjectId, ref: "User" },
    lessonCount: { type: Number, default: 0 },
  },
  { timestamps: true, versionKey: false },
);
export const Course: Model<ICourse> = (mongoose.models.Course as Model<ICourse>) ?? mongoose.model<ICourse>("Course", courseSchema);
