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
  // Search is for students: staff accounts never appear in it.
  const base: Record<string, any> = {
    status: "active",
    _id: { $ne: me._id },
    role: { $nin: ["admin", "super_admin"] },
    "privacy.profileVisibility": { $ne: "private" },
  };
  const friendIds = (await Friendship.find({ status: "accepted", $or: [{ userA: me._id }, { userB: me._id }] }).select("userA userB").lean())
    .flatMap((f) => [String(f.userA), String(f.userB)]).filter((id) => id !== String(me._id)).map((id) => new Types.ObjectId(id));
  base.$and = [{ $or: [{ "privacy.profileVisibility": { $nin: ["friends", "private"] } }, { _id: { $in: friendIds } }] }];
  if (opts.country) base.$and.push({ $or: [{ "privacy.showCountry": { $ne: false } }, { country: opts.country }] });
  if (opts.level) {
    const threshold = XP_LEVELS[Math.min(Math.max(Number(opts.level) - 1, 0), XP_LEVELS.length - 1)]?.xpRequired ?? 0;
    base.totalXp = { $gte: threshold };
  }
  if (opts.interest) base.interests = opts.interest;
  if (opts.subject) base.subjectsOfInterest = opts.subject;
  if (opts.query) {
    const safeQuery = opts.query.slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    base.$and.push({ $or: [
      { username: { $regex: safeQuery, $options: "i" } },
      { displayName: { $regex: safeQuery, $options: "i" } },
      { subjectsOfInterest: { $regex: safeQuery, $options: "i" } },
    ] });
  }
  // Verified students are pinned to the top of every search, then the highest
  // ranked. This is the promised visibility: a badge is not just decoration.
  const users = await User.find(base).sort({ verified: -1, totalXp: -1, createdAt: 1 }).limit(Math.min(Math.max(opts.limit ?? 24, 1), 100))
    .select("username displayName avatarUrl country totalXp currentStreak interests subjectsOfInterest educationLevel privacy verified verifiedAt createdAt").lean();
  return users.map((u: any) => ({
    ...publicUser(u),
    interests: u.privacy?.showFriends === false ? [] : (u.interests ?? []),
    country: u.privacy?.showCountry === false ? null : u.country ?? null,
    subjects: u.privacy?.profileVisibility === "public" ? (u.subjectsOfInterest ?? []) : [],
    academicLevel: u.privacy?.profileVisibility === "public" ? u.educationLevel ?? null : null,
    memberSince: u.createdAt,
  }));
}

export async function getSocialProfile(me: { _id: Types.ObjectId }, identifier: string) {
  const user = Types.ObjectId.isValid(identifier)
    ? await User.findById(identifier).lean()
    : await User.findOne({ username: identifier.toLowerCase() }).lean();
  if (!user || user.status !== "active") throw Object.assign(new Error("Profile not found"), { status: 404 });
  const isSelf = String(user._id) === String(me._id);
  const friendship = await Friendship.findOne({ pairKey: friendshipPairKey(String(me._id), String(user._id)) }).select("status requestedBy").lean();
  const isFriend = friendship?.status === "accepted";
  const friendRequestStatus = isFriend ? "accepted" : friendship?.status === "pending" ? (String(friendship.requestedBy) === String(me._id) ? "sent" : "received") : null;
  if (!isSelf && (user.privacy?.profileVisibility === "private" || (user.privacy?.profileVisibility === "friends" && !isFriend))) {
    throw Object.assign(new Error("Profile not found"), { status: 404 });
  }
  const friendsCount = await Friendship.countDocuments({ status: "accepted", $or: [{ userA: user._id }, { userB: user._id }] });
  const memberships = await GroupMember.find({ user: user._id, status: "joined" }).populate("group", "name avatarUrl category subject memberCount visibility").lean();
  const messageCount = await ChatMessage.countDocuments({ author: user._id, deleted: false });
  const visibleGroups = memberships.filter((m: any) => m.group?.visibility !== "private" || isSelf || isFriend);
  return {
    user: {
      ...publicUser(user as any),
      bio: user.bio ?? null,
      interests: user.privacy?.showFriends === false || (!isSelf && !isFriend) ? [] : (user.interests ?? []),
      academicLevel: !isSelf && !isFriend && user.privacy?.profileVisibility !== "public" ? null : user.educationLevel ?? null,
      achievements: (user as any).achievements ?? [],
      badges: (user as any).badges ?? [],
      titles: (user as any).titles ?? [],
      createdAt: user.createdAt,
    },
    friendsCount,
    groups: visibleGroups.map((m: any) => ({ id: String(m.group._id), name: m.group.name, avatar: m.group.avatarUrl ?? null, category: m.group.category, memberCount: m.group.memberCount, role: m.role })),
    messageCount: user.privacy?.profileVisibility === "public" || isSelf || isFriend ? messageCount : undefined,
    isFriend,
    isSelf,
    friendRequestStatus,
  };
}

export async function discoverGroups(opts: { category?: string; subject?: string; search?: string; limit?: number }) {
  const q: Record<string, unknown> = { visibility: { $ne: "private" }, status: "active" };
  if (opts.category) q.category = opts.category;
  if (opts.subject) q.subject = opts.subject;
  if (opts.search) {
    const search = opts.search.slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    q.$or = [{ name: { $regex: search, $options: "i" } }, { description: { $regex: search, $options: "i" } }];
  }
  return Group.find(q).sort({ memberCount: -1 }).limit(Math.min(Math.max(opts.limit ?? 24, 1), 100)).lean();
}
