import mongoose, { Schema, type Model, type Types } from "mongoose";
export interface ITutorConversation { _id: Types.ObjectId; user: Types.ObjectId; title: string; mode: string; level: string; subject?: string; channel: string; createdAt?: Date; updatedAt?: Date }
const convSchema = new Schema<ITutorConversation>(
  { user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true }, title: { type: String, default: "New conversation", maxlength: 140 }, mode: { type: String, default: "general" }, level: { type: String, default: "standard" }, subject: { type: String }, channel: { type: String, enum: ["text", "voice"], default: "text" } },
  { timestamps: true, versionKey: false },
);
export const TutorConversation = (mongoose.models.TutorConversation as Model<ITutorConversation>) ?? mongoose.model<ITutorConversation>("TutorConversation", convSchema);

export interface ITutorMessage { _id: Types.ObjectId; conversation: Types.ObjectId; user: Types.ObjectId; role: "user" | "assistant"; content: string; mode: string; level: string; model?: string; lessonId?: string; createdAt?: Date; updatedAt?: Date }
const msgSchema = new Schema<ITutorMessage>(
  { conversation: { type: Schema.Types.ObjectId, ref: "TutorConversation", required: true, index: true }, user: { type: Schema.Types.ObjectId, ref: "User", required: true }, role: { type: String, enum: ["user", "assistant"], required: true }, content: { type: String, required: true, maxlength: 60000 }, mode: { type: String, default: "general" }, level: { type: String, default: "standard" }, model: { type: String }, lessonId: { type: String, index: true } },
  { timestamps: true, versionKey: false },
);
export const TutorMessage = (mongoose.models.TutorMessage as Model<ITutorMessage>) ?? mongoose.model<ITutorMessage>("TutorMessage", msgSchema);

export interface IAiUsage { _id: Types.ObjectId; user: Types.ObjectId; day: string; count: number; createdAt?: Date; updatedAt?: Date }
const usageSchema = new Schema<IAiUsage>(
  { user: { type: Schema.Types.ObjectId, ref: "User", required: true }, day: { type: String, required: true }, count: { type: Number, default: 0 } },
  { timestamps: true, versionKey: false },
);
usageSchema.index({ user: 1, day: 1 }, { unique: true });
export const AiUsage = (mongoose.models.AiUsage as Model<IAiUsage>) ?? mongoose.model<IAiUsage>("AiUsage", usageSchema);
