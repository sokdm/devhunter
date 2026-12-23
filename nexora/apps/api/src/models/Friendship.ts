import mongoose, { Schema, type Model, type Types } from "mongoose";
export interface IFriendship { _id: Types.ObjectId; pairKey: string; userA: Types.ObjectId; userB: Types.ObjectId; requestedBy: Types.ObjectId; status: "pending" | "accepted" | "rejected" | "cancelled"; createdAt?: Date; updatedAt?: Date }
const schema = new Schema<IFriendship>(
  {
    pairKey: { type: String, required: true, unique: true, index: true },
    userA: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    userB: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    requestedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    status: { type: String, enum: ["pending", "accepted", "rejected", "cancelled"], default: "pending", index: true },
  },
  { timestamps: true, versionKey: false },
);
export const Friendship = (mongoose.models.Friendship as Model<IFriendship>) ?? mongoose.model<IFriendship>("Friendship", schema);
