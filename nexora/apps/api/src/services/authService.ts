import crypto from "node:crypto";
import type { Response } from "express";
import { levelForXp, type OnboardingInput, type RegisterInput } from "@nexora/shared";
import { User } from "../models/User.js";
import { COOKIE_ACCESS, COOKIE_REFRESH, createOpaqueToken, hashOpaqueToken, hashPassword, signAccessToken, signRefreshToken, verifyPassword, verifyRefreshToken } from "../utils/tokens.js";
import { badRequest, conflict, notFound, unauthorized } from "../utils/response.js";
import { isProd } from "../config/env.js";
import { sendPasswordResetOtp, sendVerificationEmail } from "./emailService.js";
import { generateTotpSecret, decryptSecret, encryptSecret, otpauthUrl, verifyTotp } from "../utils/totp.js";
import jwt from "jsonwebtoken";
import env from "../config/env.js";

const cookieOptions = { httpOnly: true, sameSite: "lax" as const, secure: isProd, path: "/" };

export function toPublicUser(u: Record<string, unknown>) {
  const level = levelForXp(Number(u.totalXp ?? 0));
  return {
    id: String(u._id),
    username: u.username,
    displayName: u.displayName,
    email: u.email,
    role: u.role,
    status: u.status,
    emailVerified: u.emailVerified,
    verified: Boolean(u.verified),
    country: u.country,
    preferredLanguage: u.preferredLanguage,
    educationLevel: u.educationLevel,
    subjectsOfInterest: u.subjectsOfInterest ?? [],
    learningGoals: u.learningGoals ?? [],
    avatarUrl: u.avatarUrl,
    bio: u.bio,
    totalXp: u.totalXp ?? 0,
    level: level.level,
    levelName: level.name,
    currentStreak: u.currentStreak ?? 0,
    onboardingCompleted: u.onboardingCompleted,
    plan: u.plan ?? "free",
    mfaEnabled: Boolean(u.mfaEnabled),
    privacy: u.privacy,
    createdAt: u.createdAt,
  };
}

export function setAuthCookies(res: Response, user: Record<string, unknown>, refreshToken: string, jti: string) {
  const access = signAccessToken(user as { _id: unknown; username: string; role: string });
  res.cookie(COOKIE_ACCESS, access, { ...cookieOptions, maxAge: 15 * 60 * 1000 });
  res.cookie(COOKIE_REFRESH, refreshToken, { ...cookieOptions, maxAge: 30 * 24 * 60 * 60 * 1000 });
  return jti;
}
export function clearAuthCookies(res: Response) {
  res.clearCookie(COOKIE_ACCESS, cookieOptions);
  res.clearCookie(COOKIE_REFRESH, cookieOptions);
}

export async function issueSession(res: Response, user: Record<string, unknown>) {
  const jti = crypto.randomBytes(16).toString("hex");
  const refresh = signRefreshToken(String(user._id), jti);
  const hash = crypto.createHash("sha256").update(refresh).digest("hex");
  await User.updateOne({ _id: user._id }, { $push: { refreshTokens: { jti, hash, expiresAt: new Date(Date.now() + 30 * 24 * 3600 * 1000) } } });
  setAuthCookies(res, user, refresh, jti);
}

export async function register(input: RegisterInput) {
  const existing = await User.findOne({ $or: [{ email: input.email }, { username: input.username.toLowerCase() }] }).select("_id email username").lean();
  if (existing) throw conflict(existing.email === input.email ? "An account with this email already exists" : "That username is taken");
  const { token, hash } = createOpaqueToken();
  const user = await User.create({
    username: input.username.toLowerCase(),
    displayName: input.displayName,
    email: input.email,
    passwordHash: await hashPassword(input.password),
    country: input.country,
    preferredLanguage: input.preferredLanguage,
    educationLevel: input.educationLevel,
    subjectsOfInterest: input.subjectsOfInterest,
    learningGoals: input.learningGoals,
    dateOfBirth: input.dateOfBirth,
    // Registration already collects the student's profile and learning
    // preferences, so there is no separate onboarding step after verification.
    onboardingCompleted: true,
    emailVerificationTokenHash: hash,
    emailVerificationExpiresAt: new Date(Date.now() + 24 * 3600 * 1000),
  });
  const plain = user.toObject() as unknown as Record<string, unknown>;
  await sendVerificationEmail(input.email, token);
  return { user: toPublicUser(plain), emailVerificationSent: true };
}

export async function login(identifier: string, password: string) {
  const user = await User.findOne({ $or: [{ email: identifier.toLowerCase() }, { username: identifier.toLowerCase() }] }).select("+passwordHash +mfaSecretEnc");
  if (!user || !(await verifyPassword(password, user.passwordHash))) throw unauthorized("Invalid email/username or password");
  if (user.status !== "active") {
    // Tell a banned student why, without leaking anything about other accounts.
    const reason = user.banReason ? ` Reason: ${user.banReason}.` : "";
    throw Object.assign(
      new Error(`This account has been suspended.${reason} Contact support if you believe this is a mistake.`),
      { status: 403, code: "ACCOUNT_BANNED" },
    );
  }
  await User.updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date(), lastActiveAt: new Date() } });
  return user.toObject() as unknown as Record<string, unknown>;
}


/** Short-lived, single-purpose token bridging password -> TOTP verification. */
export function issueMfaChallenge(userId: string): string {
  return jwt.sign({ sub: userId, type: "mfa_challenge" }, env.JWT_ACCESS_SECRET, { expiresIn: "5m" });
}

export async function verifyMfaChallenge(challengeToken: string, code: string) {
  let claims: { sub?: string; type?: string };
  try {
    claims = jwt.verify(challengeToken, env.JWT_ACCESS_SECRET) as typeof claims;
  } catch {
    throw unauthorized("Invalid or expired verification challenge");
  }
  if (claims.type !== "mfa_challenge" || !claims.sub) throw unauthorized("Invalid or expired verification challenge");
  const user = await User.findById(claims.sub).select("+mfaSecretEnc");
  if (!user || !user.mfaEnabled || !user.mfaSecretEnc) throw unauthorized("Multi-factor authentication is not enabled for this account");
  if (!verifyTotp(decryptSecret(user.mfaSecretEnc), code)) throw unauthorized("Invalid authenticator code");
  await User.updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date(), lastActiveAt: new Date() } });
  return user.toObject() as unknown as Record<string, unknown>;
}

/** Admin-only enrolment: creates an encrypted secret; MFA activates on confirm. */
export async function enrollMfa(userId: string) {
  const user = await User.findById(userId);
  if (!user || !["admin", "super_admin"].includes(user.role)) throw unauthorized("Multi-factor authentication is available to administrators only");
  const secret = generateTotpSecret();
  await User.updateOne({ _id: userId }, { $set: { mfaSecretEnc: encryptSecret(secret), mfaEnabled: false } });
  return { secret, otpauthUrl: otpauthUrl(secret, user.username) };
}

export async function confirmMfa(userId: string, code: string) {
  const user = await User.findById(userId).select("+mfaSecretEnc");
  if (!user || !["admin", "super_admin"].includes(user.role) || !user.mfaSecretEnc) throw unauthorized("Enrol in multi-factor authentication first");
  if (!verifyTotp(decryptSecret(user.mfaSecretEnc), code)) throw unauthorized("Invalid authenticator code");
  await User.updateOne({ _id: userId }, { $set: { mfaEnabled: true } });
  return { ok: true, mfaEnabled: true };
}

export async function disableMfa(userId: string, password: string) {
  const user = await User.findById(userId).select("+passwordHash");
  if (user && !["admin", "super_admin"].includes(user.role)) throw unauthorized("Multi-factor authentication is available to administrators only");
  if (!user || !(await verifyPassword(password, user.passwordHash))) throw unauthorized("Invalid password");
  await User.updateOne({ _id: userId }, { $set: { mfaEnabled: false, mfaSecretEnc: undefined } });
  return { ok: true, mfaEnabled: false };
}

export async function refreshSession(res: Response, refreshToken: string) {
  let claims;
  try { claims = verifyRefreshToken(refreshToken); } catch { throw unauthorized("Invalid or expired refresh token"); }
  const hash = crypto.createHash("sha256").update(refreshToken).digest("hex");
  const user = await User.findOne({ _id: claims.sub, "refreshTokens.jti": claims.jti, "refreshTokens.hash": hash }).select("username role status emailVerified onboardingCompleted plan");
  if (!user || user.status !== "active") throw unauthorized("Session has been revoked");
  // Rotate: remove old token, issue a new pair.
  await User.updateOne({ _id: user._id }, { $pull: { refreshTokens: { jti: claims.jti } } });
  const plain = user.toObject() as unknown as Record<string, unknown>;
  await issueSession(res, plain);
  return plain;
}

export async function logout(refreshToken?: string) {
  if (!refreshToken) return;
  try {
    const claims = verifyRefreshToken(refreshToken);
    await User.updateOne({ _id: claims.sub }, { $pull: { refreshTokens: { jti: claims.jti } } });
  } catch { /* already expired — logout is idempotent */ }
}

export async function verifyEmail(token: string) {
  const hash = hashOpaqueToken(token);
  const user = await User.findOne({ emailVerificationTokenHash: hash, emailVerificationExpiresAt: { $gt: new Date() } });
  if (!user) throw badRequest("Verification link is invalid or has expired");
  user.emailVerified = true;
  user.emailVerificationTokenHash = undefined;
  user.emailVerificationExpiresAt = undefined;
  await user.save();
  return { verified: true, user: user.toObject() as unknown as Record<string, unknown> };
}

export const RESET_OTP_TTL_MS = 10 * 60 * 1000;
export const RESET_OTP_MAX_ATTEMPTS = 5;
export const RESET_OTP_RESEND_COOLDOWN_MS = 60 * 1000;

/** Cryptographically random 6-digit code (never stored in plain text). */
export function generateResetOtp(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashResetOtp(code: string): string {
  return crypto.createHash("sha256").update(code).digest("hex");
}

export async function requestPasswordResetOtp(email: string) {
  const user = await User.findOne({ email: email.toLowerCase() }).select("+passwordResetOtpHash +passwordResetOtpExpiresAt +passwordResetOtpAttempts +passwordResetOtpSentAt");
  // Do not reveal whether the account exists.
  if (user) {
    const recentlySent = user.passwordResetOtpSentAt && Date.now() - user.passwordResetOtpSentAt.getTime() < RESET_OTP_RESEND_COOLDOWN_MS;
    if (!recentlySent) {
      const code = generateResetOtp();
      user.passwordResetOtpHash = hashResetOtp(code);
      user.passwordResetOtpExpiresAt = new Date(Date.now() + RESET_OTP_TTL_MS);
      user.passwordResetOtpAttempts = 0;
      user.passwordResetOtpSentAt = new Date();
      await user.save();
      await sendPasswordResetOtp(email, code);
    }
  }
  return { sent: true };
}

export async function resetPasswordWithOtp(email: string, code: string, password: string) {
  const user = await User.findOne({ email: email.toLowerCase() }).select("+passwordHash +passwordResetOtpHash +passwordResetOtpExpiresAt +passwordResetOtpAttempts");
  const active = user?.passwordResetOtpHash && user.passwordResetOtpExpiresAt && user.passwordResetOtpExpiresAt.getTime() > Date.now() && (user.passwordResetOtpAttempts ?? 0) < RESET_OTP_MAX_ATTEMPTS;
  if (!active) throw badRequest("The code is invalid, has expired, or too many attempts were made. Request a new code.");
  if (hashResetOtp(code) !== user.passwordResetOtpHash) {
    await User.updateOne({ _id: user._id }, { $inc: { passwordResetOtpAttempts: 1 } });
    throw badRequest("The code is invalid, has expired, or too many attempts were made. Request a new code.");
  }
  user.passwordHash = await hashPassword(password);
  user.passwordResetOtpHash = undefined;
  user.passwordResetOtpExpiresAt = undefined;
  user.passwordResetOtpAttempts = 0;
  user.passwordResetOtpSentAt = undefined;
  user.refreshTokens = [];
  await user.save();
  return { reset: true };
}

export async function completeOnboarding(userId: string, input: OnboardingInput) {
  const update: Record<string, unknown> = { onboardingCompleted: true };
  if (input.timeZone !== undefined) {
    try { new Intl.DateTimeFormat("en", { timeZone: input.timeZone }); }
    catch { throw badRequest("Invalid time zone"); }
    update.timeZone = input.timeZone;
  }
  if (input.username) {
    const clash = await User.findOne({ username: input.username.toLowerCase(), _id: { $ne: userId } }).select("_id").lean();
    if (clash) throw conflict("That username is taken");
    update.username = input.username.toLowerCase();
  }
  for (const key of ["displayName", "country", "preferredLanguage", "educationLevel", "subjectsOfInterest", "learningGoals", "avatarUrl"] as const) {
    if (input[key] !== undefined) update[key] = input[key];
  }
  if (input.showCountry !== undefined) update["privacy.showCountry"] = input.showCountry;
  const user = await User.findByIdAndUpdate(userId, { $set: update }, { new: true }).lean();
  if (!user) throw notFound("User not found");
  return toPublicUser(user as unknown as Record<string, unknown>);
}
