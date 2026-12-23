import { Types } from "mongoose";
import { Friendship } from "../models/Friendship.js";
import type { IUser } from "../models/User.js";
import { friendshipPairKey } from "@nexora/shared";
import { notify } from "./notificationService.js";
import { publicUser, findBlockedPair, resolveUserByUsernameOrId } from "./communityHelpers.js";

function otherParty(doc: any, meId: string) {
  return String(doc.userA._id ?? doc.userA) === meId ? doc.userB : doc.userA;
}

export async function sendFriendRequest(me: IUser, identifier: string) {
  const target = await resolveUserByUsernameOrId(identifier);
  if (String(target._id) === String(me._id)) throw Object.assign(new Error("You cannot send a friend request to yourself"), { status: 400 });
  if (await findBlockedPair(me._id, target._id)) throw Object.assign(new Error("You cannot add this user"), { status: 403 });
  const pairKey = friendshipPairKey(String(me._id), String(target._id));
  const existing = await Friendship.findOne({ pairKey });
  if (existing && existing.status === "accepted") throw Object.assign(new Error("You are already friends"), { status: 409 });
  if (existing && existing.status === "pending") {
    if (String(existing.requestedBy) === String(me._id)) throw Object.assign(new Error("Friend request already sent"), { status: 409 });
    // Reverse request already exists — accept it instead of creating a duplicate.
    existing.status = "accepted";
    await existing.save();
    void notify(String(target._id), "friend_accepted", "Friend request accepted", `${me.displayName} accepted your friend request`, { link: "/friends", entityType: "user", entityId: String(me._id) });
    return { status: "accepted", friend: publicUser(target) };
  }
  if (existing) {
    // A previously rejected/cancelled request can be re-sent (fresh record).
    await Friendship.deleteOne({ _id: existing._id });
  }
  const doc = await Friendship.create({ pairKey, userA: me._id, userB: target._id, requestedBy: me._id, status: "pending" });
  void notify(String(target._id), "friend_request", "New friend request", `${me.displayName} sent you a friend request`, { link: "/friends", entityType: "friendship", entityId: String(doc._id) });
  return { status: "pending", friend: publicUser(target) };
}

export async function respondFriendRequest(me: IUser, friendshipId: string, accept: boolean) {
  const doc = await Friendship.findById(friendshipId);
  if (!doc || String(doc.requestedBy) === String(me._id)) throw Object.assign(new Error("Friend request not found"), { status: 404 });
  if (![String(doc.userA), String(doc.userB)].includes(String(me._id))) throw Object.assign(new Error("Friend request not found"), { status: 404 });
  if (doc.status !== "pending") throw Object.assign(new Error("This request is no longer pending"), { status: 409 });
  doc.status = accept ? "accepted" : "rejected";
  await doc.save();
  if (accept) {
    void notify(String(doc.requestedBy), "friend_accepted", "Friend request accepted", `${me.displayName} accepted your friend request`, { link: "/friends", entityType: "user", entityId: String(me._id) });
  }
  return { status: doc.status };
}

export async function cancelFriendRequest(me: IUser, friendshipId: string) {
  const doc = await Friendship.findById(friendshipId);
  if (!doc || String(doc.requestedBy) !== String(me._id) || doc.status !== "pending") throw Object.assign(new Error("Pending friend request not found"), { status: 404 });
  await Friendship.deleteOne({ _id: doc._id });
  return { ok: true };
}

export async function removeFriend(me: IUser, identifier: string) {
  const target = await resolveUserByUsernameOrId(identifier);
  const pairKey = friendshipPairKey(String(me._id), String(target._id));
  const doc = await Friendship.findOne({ pairKey, status: "accepted" });
  if (!doc) throw Object.assign(new Error("Friendship not found"), { status: 404 });
  await Friendship.deleteOne({ _id: doc._id });
  return { ok: true };
}

export async function listFriends(me: IUser) {
  const docs = await Friendship.find({ status: "accepted", $or: [{ userA: me._id }, { userB: me._id }] })
    .populate("userA", "username displayName avatarUrl country totalXp currentStreak privacy")
    .populate("userB", "username displayName avatarUrl country totalXp currentStreak privacy")
    .lean();
  return docs.map((d: any) => publicUser(otherParty(d, String(me._id))));
}

export async function listRequests(me: IUser, incoming: boolean) {
  const query = incoming
    ? { status: "pending", $or: [{ userA: me._id }, { userB: me._id }], requestedBy: { $ne: me._id } }
    : { status: "pending", requestedBy: me._id };
  const docs = await Friendship.find(query)
    .populate("userA", "username displayName avatarUrl country totalXp currentStreak privacy")
    .populate("userB", "username displayName avatarUrl country totalXp currentStreak privacy")
    .lean();
  return docs.map((d: any) => ({ id: String(d._id), friend: publicUser(otherParty(d, String(me._id))), createdAt: d.createdAt }));
}

export async function mutualFriends(me: IUser, identifier: string) {
  const other = await resolveUserByUsernameOrId(identifier);
  if (other.privacy?.showFriends === false) throw Object.assign(new Error("This user's friends list is private"), { status: 403 });
  const mine = await Friendship.find({ status: "accepted", $or: [{ userA: me._id }, { userB: me._id }] }).select("userA userB").lean();
  const theirs = await Friendship.find({ status: "accepted", $or: [{ userA: other._id }, { userB: other._id }] }).select("userA userB").lean();
  const mineIds = new Set(mine.flatMap((d: any) => [String(d.userA), String(d.userB)]));
  const theirIds = new Set(theirs.flatMap((d: any) => [String(d.userA), String(d.userB)]));
  const mutual = [...mineIds].filter((id) => theirIds.has(id) && id !== String(me._id) && id !== String(other._id)).slice(0, 20);
  const { User } = await import("../models/User.js");
  const users = await User.find({ _id: { $in: mutual.map((id) => new Types.ObjectId(id)) } }, "username displayName avatarUrl country totalXp currentStreak privacy").lean();
  return users.map((u: any) => publicUser(u));
}

export async function friendCount(userId: string) {
  return Friendship.countDocuments({ status: "accepted", $or: [{ userA: userId }, { userB: userId }] });
}

export async function isFriend(a: string, b: string) {
  return (await Friendship.countDocuments({ pairKey: friendshipPairKey(a, b), status: "accepted" })) > 0;
}
