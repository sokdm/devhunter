import mongoose, { Schema, type Model, type Types } from "mongoose";
export interface IModule { _id: Types.ObjectId; course: Types.ObjectId; title: string; order: number; objectives: string[]; createdAt?: Date; updatedAt?: Date }
const schema = new Schema<IModule>(
  { course: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true }, title: { type: String, required: true, trim: true, maxlength: 120 }, order: { type: Number, required: true, min: 1 }, objectives: { type: [String], default: [] } },
  { timestamps: true, versionKey: false },
);
schema.index({ course: 1, order: 1 }, { unique: true });
export const Module = (mongoose.models.Module as Model<IModule>) ?? mongoose.model<IModule>("Module", schema);
