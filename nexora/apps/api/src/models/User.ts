import mongoose, { Schema, type Model, type Types } from "mongoose";
import { EDUCATION_LEVELS, LEARNING_GOALS, PLANS, ROLES, SUBJECTS } from "@nexora/shared";

export interface RefreshTokenRecord { jti: string; hash: string; expiresAt: Date; createdAt?: Date }
export interface PrivacySettingsDoc {
  showCountry: boolean; showEmail: boolean; showRankings: boolean; showStreak: boolean; showAchievements: boolean;
  showPresence: boolean; showFriends: boolean; showGroups: boolean;
  profileVisibility: "public" | "friends" | "private";
}
export interface IUser {
  _id: Types.ObjectId;
  username: string; displayName: string; email: string; passwordHash: string;
  role: (typeof ROLES)[number]; status: "active" | "suspended" | "deactivated";
  emailVerified: boolean;
  /** Green "verified student" badge, granted by an administrator. */
  verified: boolean;
  verifiedAt?: Date;
  verifiedBy?: Types.ObjectId;
  emailVerificationTokenHash?: string; emailVerificationExpiresAt?: Date;
  passwordResetOtpHash?: string; passwordResetOtpExpiresAt?: Date; passwordResetOtpAttempts?: number; passwordResetOtpSentAt?: Date;
  country?: string; preferredLanguage: string; timeZone?: string; educationLevel?: string;
  subjectsOfInterest: string[]; learningGoals: string[]; dateOfBirth?: Date;
  avatarUrl?: string; bio?: string; interests: string[]; totalXp: number; currentStreak: number; mfaEnabled: boolean; mfaSecretEnc?: string;
  lastActiveAt?: Date; restrictedUntil?: Date; onboardingCompleted: boolean; privacy: PrivacySettingsDoc;
  /** Ban metadata. `status: "suspended"` is what the auth middleware enforces. */
  banReason?: string;
  bannedAt?: Date;
  bannedBy?: Types.ObjectId;
  refreshTokens: RefreshTokenRecord[]; lastLoginAt?: Date;
  plan: (typeof PLANS)[number]; planUpdatedAt?: Date;
  createdAt?: Date; updatedAt?: Date;
}

const refreshTokenSchema = new Schema<RefreshTokenRecord>(
  { jti: { type: String, required: true }, hash: { type: String, required: true, select: false }, expiresAt: { type: Date, required: true }, createdAt: { type: Date, default: Date.now } },
  { _id: false },
);
const privacySchema = new Schema<PrivacySettingsDoc>(
  {
    showCountry: { type: Boolean, default: true }, showEmail: { type: Boolean, default: false },
    showRankings: { type: Boolean, default: true }, showStreak: { type: Boolean, default: true },
    showAchievements: { type: Boolean, default: true },
    showPresence: { type: Boolean, default: true },
    showFriends: { type: Boolean, default: true },
    showGroups: { type: Boolean, default: true },
    profileVisibility: { type: String, enum: ["public", "friends", "private"], default: "public" },
  },
  { _id: false },
);

const userSchema = new Schema<IUser>(
  {
    username: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true, maxlength: 24 },
    displayName: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: "student", index: true },
    status: { type: String, enum: ["active", "suspended", "deactivated"], default: "active" },
    emailVerified: { type: Boolean, default: false },
    verified: { type: Boolean, default: false, index: true },
    verifiedAt: { type: Date },
    verifiedBy: { type: Schema.Types.ObjectId, ref: "User" },
    emailVerificationTokenHash: { type: String, select: false },
    emailVerificationExpiresAt: { type: Date, select: false },
    passwordResetOtpHash: { type: String, select: false },
    passwordResetOtpExpiresAt: { type: Date, select: false },
    passwordResetOtpAttempts: { type: Number, default: 0, min: 0 },
    passwordResetOtpSentAt: { type: Date, select: false },
    country: { type: String, trim: true, maxlength: 80 },
    preferredLanguage: { type: String, default: "en", maxlength: 20 },
    timeZone: { type: String, default: "UTC", maxlength: 64 },
    educationLevel: { type: String, enum: EDUCATION_LEVELS },
    subjectsOfInterest: { type: [String], enum: SUBJECTS, default: [] },
    learningGoals: { type: [String], enum: LEARNING_GOALS, default: [] },
    dateOfBirth: { type: Date },
    avatarUrl: { type: String, maxlength: 500 },
    interests: { type: [String], default: [] },
    bio: { type: String, maxlength: 300 },
    totalXp: { type: Number, default: 0, min: 0 },
    mfaEnabled: { type: Boolean, default: false },
    mfaSecretEnc: { type: String, select: false },
    currentStreak: { type: Number, default: 0, min: 0 },
    lastActiveAt: { type: Date },
    restrictedUntil: { type: Date },
    banReason: { type: String, trim: true, maxlength: 300 },
    bannedAt: { type: Date },
    bannedBy: { type: Schema.Types.ObjectId, ref: "User" },
    onboardingCompleted: { type: Boolean, default: false },
    privacy: { type: privacySchema, default: () => ({}) },
    refreshTokens: { type: [refreshTokenSchema], default: [] },
    lastLoginAt: { type: Date },
    plan: { type: String, enum: PLANS, default: "free", index: true },
    planUpdatedAt: { type: Date },
  },
  { timestamps: true, versionKey: false },
);
userSchema.index({ totalXp: -1 });
userSchema.index({ emailVerified: 1 });
userSchema.index({ createdAt: -1 });

export const User: Model<IUser> = (mongoose.models.User as Model<IUser>) ?? mongoose.model<IUser>("User", userSchema);
