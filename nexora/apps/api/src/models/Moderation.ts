import mongoose, { Schema, type Model, type Types } from "mongoose";

export interface IReport { _id: Types.ObjectId; reporter: Types.ObjectId; targetType: "message" | "user" | "group"; targetId: string; reason: string; details?: string; status: "open" | "under_review" | "resolved" | "dismissed"; reviewedBy?: Types.ObjectId; reviewedAt?: Date; createdAt?: Date; updatedAt?: Date }
const reportSchema = new Schema<IReport>(
  {
    reporter: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    targetType: { type: String, enum: ["message", "user", "group"], required: true, index: true },
    targetId: { type: String, required: true, index: true }, reason: { type: String, required: true, maxlength: 120 },
    details: { type: String, maxlength: 1000 }, status: { type: String, enum: ["open", "under_review", "resolved", "dismissed"], default: "open", index: true },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User" }, reviewedAt: { type: Date },
  },
  { timestamps: true, versionKey: false },
);
export const Report = (mongoose.models.Report as Model<IReport>) ?? mongoose.model<IReport>("Report", reportSchema);

export interface IBlock { _id: Types.ObjectId; blocker: Types.ObjectId; blocked: Types.ObjectId; reason?: string; createdAt?: Date; updatedAt?: Date }
const blockSchema = new Schema<IBlock>({ blocker: { type: Schema.Types.ObjectId, ref: "User", required: true }, blocked: { type: Schema.Types.ObjectId, ref: "User", required: true }, reason: { type: String, maxlength: 300 } }, { timestamps: true, versionKey: false });
blockSchema.index({ blocker: 1, blocked: 1 }, { unique: true });
export const Block = (mongoose.models.Block as Model<IBlock>) ?? mongoose.model<IBlock>("Block", blockSchema);

export interface IMute { _id: Types.ObjectId; moderator: Types.ObjectId; user: Types.ObjectId; channel?: Types.ObjectId; expiresAt: Date; reason?: string; createdAt?: Date; updatedAt?: Date }
const muteSchema = new Schema<IMute>(
  { moderator: { type: Schema.Types.ObjectId, ref: "User", required: true }, user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true }, channel: { type: Schema.Types.ObjectId, ref: "Channel" }, expiresAt: { type: Date, required: true, index: true }, reason: { type: String, maxlength: 300 } },
  { timestamps: true, versionKey: false },
);
export const Mute = (mongoose.models.Mute as Model<IMute>) ?? mongoose.model<IMute>("Mute", muteSchema);

export interface IWarning { _id: Types.ObjectId; user: Types.ObjectId; issuedBy: Types.ObjectId; reason: string; severity: "low" | "medium" | "high"; createdAt?: Date; updatedAt?: Date }
const warningSchema = new Schema<IWarning>({ user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true }, issuedBy: { type: Schema.Types.ObjectId, ref: "User", required: true }, reason: { type: String, required: true, maxlength: 500 }, severity: { type: String, enum: ["low", "medium", "high"], default: "low" } }, { timestamps: true, versionKey: false });
export const Warning = (mongoose.models.Warning as Model<IWarning>) ?? mongoose.model<IWarning>("Warning", warningSchema);

export interface IAuditLog { _id: Types.ObjectId; actor: Types.ObjectId; action: string; targetType: string; targetId: string; reason?: string; details?: Record<string, unknown>; createdAt?: Date; updatedAt?: Date }
const auditSchema = new Schema<IAuditLog>({ actor: { type: Schema.Types.ObjectId, ref: "User", required: true }, action: { type: String, required: true, index: true }, targetType: { type: String, required: true }, targetId: { type: String, required: true }, reason: { type: String, maxlength: 500 }, details: { type: Schema.Types.Mixed, default: {} } }, { timestamps: true, versionKey: false });
export const AuditLog = (mongoose.models.AuditLog as Model<IAuditLog>) ?? mongoose.model<IAuditLog>("AuditLog", auditSchema);

export interface IAppeal { _id: Types.ObjectId; user: Types.ObjectId; message: string; status: "open" | "reviewed" | "upheld" | "overturned"; reviewedBy?: Types.ObjectId; createdAt?: Date; updatedAt?: Date }
const appealSchema = new Schema<IAppeal>({ user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true }, message: { type: String, required: true, maxlength: 2000 }, status: { type: String, enum: ["open", "reviewed", "upheld", "overturned"], default: "open" }, reviewedBy: { type: Schema.Types.ObjectId, ref: "User" } }, { timestamps: true, versionKey: false });
export const Appeal = (mongoose.models.Appeal as Model<IAppeal>) ?? mongoose.model<IAppeal>("Appeal", appealSchema);
