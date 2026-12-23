import mongoose, { Schema, type Model, type Types } from "mongoose";
import type { ContentBlock } from "@nexora/shared";

export interface ILesson {
  _id: Types.ObjectId; course: Types.ObjectId; module?: Types.ObjectId; title: string; order: number;
  xpReward: number; durationMinutes: number; contentType: string; isPublished: boolean;
  prerequisites: Types.ObjectId[]; objectives: string[]; blocks: ContentBlock[];
  createdAt?: Date; updatedAt?: Date;
}
const schema = new Schema<ILesson>(
  {
    course: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    module: { type: Schema.Types.ObjectId, ref: "Module" },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    order: { type: Number, required: true, min: 1 },
    xpReward: { type: Number, default: 10, min: 0 },
    durationMinutes: { type: Number, default: 5 },
    contentType: { type: String, enum: ["lesson", "quiz", "video", "practice"], default: "lesson" },
    isPublished: { type: Boolean, default: true },
    prerequisites: { type: [Schema.Types.ObjectId], ref: "Lesson", default: [] },
    objectives: { type: [String], default: [] },
    // @ts-expect-error Mongoose Mixed arrays need a runtime-only definition
    blocks: { type: [Schema.Types.Mixed], default: [] },
  },
  { timestamps: true, versionKey: false },
);
schema.index({ course: 1, order: 1 }, { unique: true });
export const Lesson = (mongoose.models.Lesson as Model<ILesson>) ?? mongoose.model<ILesson>("Lesson", schema);
