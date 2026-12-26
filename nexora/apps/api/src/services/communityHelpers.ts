import { Types } from "mongoose";
import { User, type IUser } from "../models/User.js";
import { Block, Mute } from "../models/Moderation.js";
import { Presence } from "../models/Presence.js";
import { levelForXp, roleHasPermission, screenContent, type Permission } from "@nexora/shared";

/** Load the full user document for the authenticated request (routes only carry id/username/role). */
export async function loadMe(userId: string): Promise<IUser> {
  const user = await User.findById(userId);
  if (!user || user.status !== "active") throw Object.assign(new Error("User not found"), { status: 404 });
  return user;
}

export function hasPermission(user: Pick<IUser, "role">, permission: Permission): boolean {
  return roleHasPermission(user.role as never, permission);
}

export function canModerate(user: Pick<IUser, "role">): boolean {
  return hasPermission(user, "chat:moderate") || user.role === "admin" || user.role === "super_admin";
}

/** Minimal public-safe user projection used across community features. Never includes email. */
export function publicUser(u: Partial<IUser> & { _id?: Types.ObjectId }) {
  return {
    id: String(u._id),
    username: u.username,
    displayName: u.displayName,
    avatar: u.avatarUrl ?? null,
    country: u.privacy?.showCountry === false ? null : (u.country ?? null),
    level: levelForXp(u.totalXp ?? 0).level,
    xp: u.totalXp ?? 0,
    streak: u.currentStreak ?? 0,
    verified: Boolean(u.verified),
    role: u.role ?? "student",
  };
}

export async function resolveUserByUsernameOrId(identifier: string): Promise<any> {
  const user = Types.ObjectId.isValid(identifier)
    ? await User.findById(identifier)
    : await User.findOne({ username: identifier.toLowerCase() });
  if (!user) throw Object.assign(new Error("User not found"), { status: 404 });
  return user;
}

export async function findBlockedPair(a: Types.ObjectId | string, b: Types.ObjectId | string): Promise<boolean> {
  return (await Block.countDocuments({ $or: [{ blocker: a, blocked: b }, { blocker: b, blocked: a }] })) > 0;
}

export async function isUserMuted(userId: Types.ObjectId | string): Promise<boolean> {
  return (await Mute.countDocuments({ user: userId, expiresAt: { $gt: new Date() } })) > 0;
}

export function isUserRestricted(user: Pick<IUser, "restrictedUntil">): boolean {
  return !!user.restrictedUntil && user.restrictedUntil.getTime() > Date.now();
}

export async function assertCanChat(user: IUser): Promise<void> {
  if (await isUserMuted(user._id)) throw Object.assign(new Error("You are currently muted in the community. Please try again later."), { status: 403 });
  if (isUserRestricted(user)) throw Object.assign(new Error("Your community access is temporarily restricted. Please file an appeal if you believe this is a mistake."), { status: 403 });
}

export function screenOrThrow(content: string): void {
  const result = screenContent(content);
  if (result.flagged) throw Object.assign(new Error("Your message was flagged by automatic content screening. Please review it and try again."), { status: 422 });
}

/** Simple in-process per-user rate limiter for chat sends (defence in depth alongside DB checks). */
const sendTimes = new Map<string, number[]>();
export function rateLimitChat(userId: string, max = 20, windowMs = 60_000): boolean {
  const now = Date.now();
  const times = (sendTimes.get(userId) ?? []).filter((t) => now - t < windowMs);
  if (times.length >= max) return false;
  times.push(now);
  sendTimes.set(userId, times);
  return true;
}

export async function setPresence(userId: Types.ObjectId, status: "online" | "away" | "offline", showPresence?: boolean) {
  await Presence.findOneAndUpdate(
    { user: userId },
    { $set: { status, lastSeenAt: new Date(), ...(showPresence !== undefined ? { showPresence } : {}) } },
    { upsert: true, new: true },
  );
}

export async function presenceMap(userIds: (Types.ObjectId | string)[]) {
  const unique = [...new Set(userIds.map(String))];
  if (!unique.length) return new Map<string, { status: string; lastSeenAt?: Date }>();
  const docs = await Presence.find({ user: { $in: unique.map((id) => new Types.ObjectId(id)) } }).lean();
  const map = new Map<string, { status: string; lastSeenAt?: Date }>();
  for (const d of docs) map.set(String(d.user), { status: d.status, lastSeenAt: d.lastSeenAt });
  return map;
}
