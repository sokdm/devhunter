import mongoose, { Schema, type Model, type Types } from "mongoose";
export interface IPollOption { text: string; votes: Types.ObjectId[] }
export interface IChatMessage {
  _id: Types.ObjectId; author: Types.ObjectId; channel?: Types.ObjectId; group?: Types.ObjectId;
  content: string; kind: "text" | "poll" | "resource" | "image" | "voice" | "sticker"; replyTo?: Types.ObjectId;
  poll?: { question: string; options: IPollOption[] };
  resource?: { name: string; url: string; kind: string };
  reactions: { user: Types.ObjectId; emoji: string }[];
  pinned: boolean; pinnedBy?: Types.ObjectId; edited: boolean; deleted: boolean; flagged: boolean;
  createdAt?: Date; updatedAt?: Date;
}
const pollOptionSchema = new Schema<IPollOption>({ text: { type: String, required: true }, votes: { type: [Schema.Types.ObjectId], ref: "User", default: [] } }, { _id: false });
const schema = new Schema<IChatMessage>(
  {
    author: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    channel: { type: Schema.Types.ObjectId, ref: "Channel", index: true },
    group: { type: Schema.Types.ObjectId, ref: "Group", index: true },
    content: { type: String, default: "", maxlength: 2000 },
    kind: { type: String, enum: ["text", "poll", "resource", "image", "voice", "sticker"], default: "text" },
    replyTo: { type: Schema.Types.ObjectId, ref: "ChatMessage" },
    poll: { type: new Schema({ question: { type: String, required: true }, options: { type: [pollOptionSchema], default: [] } }, { _id: false }) },
    resource: { type: new Schema({ name: { type: String, required: true }, url: { type: String, required: true }, kind: { type: String, default: "link" } }, { _id: false }) },
    reactions: { type: [new Schema({ user: { type: Schema.Types.ObjectId, ref: "User", required: true }, emoji: { type: String, required: true } }, { _id: false })], default: [] },
    pinned: { type: Boolean, default: false, index: true }, pinnedBy: { type: Schema.Types.ObjectId, ref: "User" },
    edited: { type: Boolean, default: false }, deleted: { type: Boolean, default: false, index: true }, flagged: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false },
);
schema.index({ channel: 1, createdAt: -1 });
schema.index({ group: 1, createdAt: -1 });
export const ChatMessage = (mongoose.models.ChatMessage as Model<IChatMessage>) ?? mongoose.model<IChatMessage>("ChatMessage", schema);
