import mongoose, { Schema, type Model, type Types } from "mongoose";
export interface IChannel { _id: Types.ObjectId; name: string; slug: string; description?: string; category: string; rules?: string; status: "active" | "archived"; position: number; moderators: Types.ObjectId[]; createdBy?: Types.ObjectId; createdAt?: Date; updatedAt?: Date }
const schema = new Schema<IChannel>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    slug: { type: String, required: true, unique: true, index: true },
    description: { type: String, maxlength: 500 }, category: { type: String, default: "general", index: true },
    rules: { type: String, maxlength: 2000 },
    status: { type: String, enum: ["active", "archived"], default: "active", index: true },
    position: { type: Number, default: 0, index: true },
    moderators: { type: [Schema.Types.ObjectId], ref: "User", default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true, versionKey: false },
);
export const Channel = (mongoose.models.Channel as Model<IChannel>) ?? mongoose.model<IChannel>("Channel", schema);
