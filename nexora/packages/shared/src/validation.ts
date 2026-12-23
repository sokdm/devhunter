import { z } from "zod";
import { EDUCATION_LEVELS, LEARNING_GOALS, SUBJECTS } from "./catalog.js";

const usernameSchema = z
  .string()
  .trim()
  .min(3)
  .max(24)
  .regex(/^[a-zA-Z0-9_]+$/, "Username may only contain letters, numbers and underscores");

export const registerSchema = z.object({
  username: usernameSchema,
  displayName: z.string().trim().min(1).max(80),
  email: z.string().trim().email().max(160),
  password: z.string().min(8).max(128),
  country: z.string().trim().min(1).max(80).optional(),
  preferredLanguage: z.string().trim().min(2).max(20).default("en"),
  educationLevel: z.enum(EDUCATION_LEVELS).optional(),
  subjectsOfInterest: z.array(z.enum(SUBJECTS)).max(10).default([]),
  learningGoals: z.array(z.enum(LEARNING_GOALS)).max(5).default([]),
  dateOfBirth: z.string().date().optional(),
  acceptTerms: z.literal(true),
});

export const loginSchema = z.object({
  identifier: z.string().trim().min(3).max(160), // email or username
  password: z.string().min(1).max(128),
});

export const onboardingSchema = z.object({
  username: usernameSchema.optional(),
  displayName: z.string().trim().min(1).max(80).optional(),
  country: z.string().trim().min(1).max(80).optional(),
  preferredLanguage: z.string().trim().min(2).max(20).optional(),
  timeZone: z.string().trim().min(1).max(64).optional(),
  educationLevel: z.enum(EDUCATION_LEVELS).optional(),
  subjectsOfInterest: z.array(z.enum(SUBJECTS)).max(10).optional(),
  learningGoals: z.array(z.enum(LEARNING_GOALS)).max(5).optional(),
  avatarUrl: z.string().url().max(500).optional(),
  showCountry: z.boolean().optional(),
});

export const forgotPasswordOtpSchema = z.object({ email: z.string().trim().email() });
export const resetPasswordOtpSchema = z.object({
  email: z.string().trim().email(),
  code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code from your email"),
  password: z.string().min(8).max(128),
});
export const verifyEmailSchema = z.object({ token: z.string().min(20) });
export const refreshSchema = z.object({}); // refresh token comes from HttpOnly cookie

export const profileUpdateSchema = z.object({
  displayName: z.string().trim().min(1).max(80).optional(),
  country: z.string().trim().min(1).max(80).optional(),
  preferredLanguage: z.string().trim().min(2).max(20).optional(),
  timeZone: z.string().trim().min(1).max(64).optional(),
  educationLevel: z.enum(EDUCATION_LEVELS).optional(),
  subjectsOfInterest: z.array(z.enum(SUBJECTS)).max(10).optional(),
  learningGoals: z.array(z.enum(LEARNING_GOALS)).max(5).optional(),
  avatarUrl: z.string().url().max(500).optional(),
  bio: z.string().trim().max(300).optional(),
});

export const privacySettingsSchema = z.object({
  showCountry: z.boolean().optional(),
  showEmail: z.boolean().optional(),
  showRankings: z.boolean().optional(),
  showStreak: z.boolean().optional(),
  showAchievements: z.boolean().optional(),
  showPresence: z.boolean().optional(),
  showFriends: z.boolean().optional(),
  showGroups: z.boolean().optional(),
  profileVisibility: z.enum(["public", "friends", "private"]).optional(),
});

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type OnboardingInput = z.infer<typeof onboardingSchema>;
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
export type PrivacySettingsInput = z.infer<typeof privacySettingsSchema>;
export type PaginationInput = z.infer<typeof paginationSchema>;
