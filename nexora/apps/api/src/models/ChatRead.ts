import mongoose, { Schema, type Model, type Types } from "mongoose";

/**
 * Last time a student opened a room. Unread counts are derived from it, so the
 * data stays tiny and a badge can never drift out of sync with the messages.
 */
export interface IChatRead {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  scopeType: "channel" | "group";
  scope: Types.ObjectId;
  lastReadAt: Date;
}

const schema = new Schema<IChatRead>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    scopeType: { type: String, enum: ["channel", "group"], required: true },
    scope: { type: Schema.Types.ObjectId, required: true, index: true },
    lastReadAt: { type: Date, default: () => new Date() },
  },
  { timestamps: true, versionKey: false },
);
schema.index({ user: 1, scopeType: 1, scope: 1 }, { unique: true });

export const ChatRead = (mongoose.models.ChatRead as Model<IChatRead>) ?? mongoose.model<IChatRead>("ChatRead", schema);
