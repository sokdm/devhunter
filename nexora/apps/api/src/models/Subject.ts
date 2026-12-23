import mongoose, { Schema, type Model, type Types } from "mongoose";
export interface ISubject { _id: Types.ObjectId; name: string; category: string; description?: string; isActive: boolean; createdBy?: Types.ObjectId; createdAt?: Date; updatedAt?: Date }
const schema = new Schema<ISubject>(
  { name: { type: String, required: true, unique: true, trim: true, index: true }, category: { type: String, enum: ["academic", "programming", "technology", "business", "entrepreneurship", "languages", "professional_skills"], default: "academic", index: true }, description: { type: String, maxlength: 500 }, isActive: { type: Boolean, default: true }, createdBy: { type: Schema.Types.ObjectId, ref: "User" } },
  { timestamps: true, versionKey: false },
);
export const Subject = (mongoose.models.Subject as Model<ISubject>) ?? mongoose.model<ISubject>("Subject", schema);
