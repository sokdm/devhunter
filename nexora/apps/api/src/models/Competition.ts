import mongoose, { Schema, type Model, type Types } from "mongoose";
import { SUBJECTS } from "@nexora/shared";

export interface ICompetition {
  _id: Types.ObjectId; slug: string; title: string; description?: string; subject: string;
  format?: string; startsAt: Date; endsAt: Date; status: "upcoming" | "live" | "ended";
  prizeDescription?: string; winners: Types.ObjectId[]; createdAt?: Date; updatedAt?: Date;
}
const competitionSchema = new Schema<ICompetition>(
  {
    slug: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, trim: true, maxlength: 1000 },
    subject: { type: String, enum: SUBJECTS, required: true },
    format: { type: String, trim: true, maxlength: 120 },
    startsAt: { type: Date, required: true, index: true },
    endsAt: { type: Date, required: true },
    status: { type: String, enum: ["upcoming", "live", "ended"], default: "upcoming", index: true },
    prizeDescription: { type: String, trim: true, maxlength: 300 },
    winners: { type: [Schema.Types.ObjectId], ref: "User", default: [] },
  },
  { timestamps: true, versionKey: false },
);
export const Competition: Model<ICompetition> = (mongoose.models.Competition as Model<ICompetition>) ?? mongoose.model<ICompetition>("Competition", competitionSchema);
