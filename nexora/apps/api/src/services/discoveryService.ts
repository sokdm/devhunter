import { Types } from "mongoose";
import { User } from "../models/User.js";
import { Group, GroupMember } from "../models/Group.js";
import { Friendship } from "../models/Friendship.js";
import { ChatMessage } from "../models/ChatMessage.js";
import { XP_LEVELS, friendshipPairKey } from "@nexora/shared";
import { publicUser } from "./communityHelpers.js";

/**
 * Student discovery. Publicly-visible fields only; country visibility is
 * honoured per privacy flags. Never exposes email, phone or precise location.
 */
export async function discoverStudents(me: { _id: Types.ObjectId }, opts: { query?: string; subject?: string; interest?: string; country?: string; level?: string; limit?: number }) {
  const base: Record<string, unknown> = { status: "active", _id: { $ne: me._id } };
  if (opts.country) base.country = opts.country;
  if (opts.level) {
    const threshold = XP_LEVELS[Math.min(Math.max(Number(opts.level) - 1, 0), XP_LEVELS.length - 1)]?.xpRequired ?? 0;
    base.totalXp = { $gte: threshold };
  }
  if (opts.interest) base.interests = opts.interest;
  if (opts.subject) base.subjectsOfInterest = opts.subject;
  if (opts.query) base.$or = [
    { username: { $regex: opts.query, $options: "i" } },
    { displayName: { $regex: opts.query, $options: "i" } },
    { subjectsOfInterest: { $regex: opts.query, $options: "i" } },
  ];
  const users = await User.find(base).sort({ totalXp: -1 }).limit(opts.limit ?? 24)
    .select("username displayName avatarUrl country totalXp currentStreak interests subjectsOfInterest educationLevel privacy createdAt").lean();
  return users.map((u: any) => ({
    ...publicUser(u),
    interests: u.privacy?.showFriends === false ? [] : (u.interests ?? []),
    subjects: u.subjectsOfInterest ?? [],
    academicLevel: u.educationLevel ?? null,
    memberSince: u.createdAt,
  }));
}

export async function getSocialProfile(me: { _id: Types.ObjectId }, identifier: string) {
  const user = Types.ObjectId.isValid(identifier)
    ? await User.findById(identifier).lean()
    : await User.findOne({ username: identifier.toLowerCase() }).lean();
  if (!user || user.status !== "active") throw Object.assign(new Error("Profile not found"), { status: 404 });
  const friendsCount = await Friendship.countDocuments({ status: "accepted", $or: [{ userA: user._id }, { userB: user._id }] });
  const memberships = await GroupMember.find({ user: user._id, status: "joined" }).populate("group", "name avatarUrl category subject memberCount visibility").lean();
  const visibleGroups = memberships.filter((m: any) => m.group?.visibility !== "private");
  const messageCount = await ChatMessage.countDocuments({ author: user._id, deleted: false });
  return {
    user: {
      ...publicUser(user as any),
      bio: user.bio ?? null,
      interests: user.privacy?.showFriends === false ? [] : (user.interests ?? []),
      academicLevel: user.educationLevel ?? null,
      achievements: (user as any).achievements ?? [],
      badges: (user as any).badges ?? [],
      titles: (user as any).titles ?? [],
      createdAt: user.createdAt,
    },
    friendsCount,
    groups: visibleGroups.map((m: any) => ({ id: String(m.group._id), name: m.group.name, avatar: m.group.avatarUrl ?? null, category: m.group.category, memberCount: m.group.memberCount, role: m.role })),
    messageCount,
    isFriend: (await Friendship.countDocuments({ pairKey: friendshipPairKey(String(me._id), String(user._id)), status: "accepted" })) > 0,
  };
}

export async function discoverGroups(opts: { category?: string; subject?: string; search?: string; limit?: number }) {
  const q: Record<string, unknown> = { visibility: { $ne: "private" }, status: "active" };
  if (opts.category) q.category = opts.category;
  if (opts.subject) q.subject = opts.subject;
  if (opts.search) q.$or = [{ name: { $regex: opts.search, $options: "i" } }, { description: { $regex: opts.search, $options: "i" } }];
  return Group.find(q).sort({ memberCount: -1 }).limit(opts.limit ?? 24).lean();
}
