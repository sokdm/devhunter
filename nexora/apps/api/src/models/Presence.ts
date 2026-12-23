import mongoose, { Schema, type Model, type Types } from "mongoose";
export interface IPresence { _id: Types.ObjectId; user: Types.ObjectId; status: "online" | "away" | "offline"; showPresence: boolean; lastSeenAt?: Date; createdAt?: Date; updatedAt?: Date }
const schema = new Schema<IPresence>(
  { user: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true }, status: { type: String, enum: ["online", "away", "offline"], default: "offline" }, showPresence: { type: Boolean, default: true }, lastSeenAt: { type: Date } },
  { timestamps: true, versionKey: false },
);
export const Presence = (mongoose.models.Presence as Model<IPresence>) ?? mongoose.model<IPresence>("Presence", schema);
