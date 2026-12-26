import mongoose, { Schema, type Model, type Types } from "mongoose";
export interface INotification { _id: Types.ObjectId; user: Types.ObjectId; type: string; title: string; body: string; read: boolean; dedupKey?: string; data?: Record<string, unknown>; createdAt?: Date; updatedAt?: Date }
const schema = new Schema<INotification>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: { type: String, enum: ["daily_goal", "incomplete_lesson", "new_course", "exam_schedule", "exam_result", "revision", "ai_update", "quiz_result", "friend_request", "friend_accepted", "group_invite", "group_join_request", "group_membership", "mention", "reply", "reaction", "moderator_announcement", "community_update", "xp_award", "mission_claim", "level_up"], required: true, index: true },
    title: { type: String, required: true, maxlength: 160 }, body: { type: String, required: true, maxlength: 1000 },
    read: { type: Boolean, default: false }, dedupKey: { type: String }, data: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true, versionKey: false },
);
schema.index({ user: 1, dedupKey: 1 }, { unique: true, sparse: true });
schema.index({ user: 1, createdAt: -1 });
export const Notification = (mongoose.models.Notification as Model<INotification>) ?? mongoose.model<INotification>("Notification", schema);

export interface INotificationPrefs { _id: Types.ObjectId; user: Types.ObjectId; dailyGoals: boolean; incompleteLessons: boolean; newCourses: boolean; examSchedules: boolean; examResults: boolean; revision: boolean; aiUpdates: boolean; friendRequests: boolean; groupActivity: boolean; repliesAndReactions: boolean; announcements: boolean; createdAt?: Date; updatedAt?: Date }
const prefsSchema = new Schema<INotificationPrefs>(
  { user: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true }, dailyGoals: { type: Boolean, default: true }, incompleteLessons: { type: Boolean, default: true }, newCourses: { type: Boolean, default: true }, examSchedules: { type: Boolean, default: true }, examResults: { type: Boolean, default: true }, revision: { type: Boolean, default: true }, aiUpdates: { type: Boolean, default: true } },
  { timestamps: true, versionKey: false },
);
export const NotificationPrefs = (mongoose.models.NotificationPrefs as Model<INotificationPrefs>) ?? mongoose.model<INotificationPrefs>("NotificationPrefs", prefsSchema);
