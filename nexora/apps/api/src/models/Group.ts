import mongoose, { Schema, type Model, type Types } from "mongoose";
export interface IGroup { _id: Types.ObjectId; name: string; slug: string; description?: string; avatarUrl?: string; category: string; subject?: string; visibility: "public" | "private"; joinPolicy: "open" | "request" | "invite_only"; rules?: string; status: "active" | "archived"; owner: Types.ObjectId; memberCount: number; createdAt?: Date; updatedAt?: Date }
const schema = new Schema<IGroup>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    slug: { type: String, required: true, unique: true, index: true },
    description: { type: String, maxlength: 1000 }, avatarUrl: { type: String, maxlength: 500 },
    category: { type: String, default: "academic", index: true }, subject: { type: String, maxlength: 60, index: true },
    visibility: { type: String, enum: ["public", "private"], default: "public", index: true },
    joinPolicy: { type: String, enum: ["open", "request", "invite_only"], default: "request" },
    rules: { type: String, maxlength: 2000 }, status: { type: String, enum: ["active", "archived"], default: "active", index: true },
    owner: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    memberCount: { type: Number, default: 0 },
  },
  { timestamps: true, versionKey: false },
);
export const Group = (mongoose.models.Group as Model<IGroup>) ?? mongoose.model<IGroup>("Group", schema);

export interface IGroupMember { _id: Types.ObjectId; group: Types.ObjectId; user: Types.ObjectId; role: "owner" | "moderator" | "member"; status: "pending" | "invited" | "joined" | "removed"; invitedBy?: Types.ObjectId; note?: string; joinedAt?: Date; createdAt?: Date; updatedAt?: Date }
const memberSchema = new Schema<IGroupMember>(
  {
    group: { type: Schema.Types.ObjectId, ref: "Group", required: true, index: true },
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    role: { type: String, enum: ["owner", "moderator", "member"], default: "member" },
    status: { type: String, enum: ["pending", "invited", "joined", "removed"], default: "joined" },
    note: { type: String, maxlength: 500 },
    invitedBy: { type: Schema.Types.ObjectId, ref: "User" }, joinedAt: { type: Date },
  },
  { timestamps: true, versionKey: false },
);
memberSchema.index({ group: 1, user: 1 }, { unique: true });
export const GroupMember = (mongoose.models.GroupMember as Model<IGroupMember>) ?? mongoose.model<IGroupMember>("GroupMember", memberSchema);
