import { Types } from "mongoose";
import { User } from "../models/User.js";
import { GroupMember } from "../models/Group.js";
import { presenceMap, setPresence } from "./communityHelpers.js";

export async function setMyPresence(userId: Types.ObjectId, status: "online" | "away" | "offline", showPresence?: boolean) {
  await setPresence(userId, status, showPresence);
  return { status, showPresence };
}

/** Presence for a set of users, respecting each user's showPresence privacy flag. */
export async function publicPresence(userIds: string[]) {
  const map = await presenceMap(userIds);
  const users = await User.find({ _id: { $in: userIds.map((id) => new Types.ObjectId(id)) } }, "privacy").lean();
  const hidden = new Set(users.filter((u: any) => u.privacy?.showPresence === false).map((u: any) => String(u._id)));
  const out: Record<string, { status: string; lastSeenAt: string | null }> = {};
  for (const id of userIds) {
    if (hidden.has(id)) out[id] = { status: "offline", lastSeenAt: null };
    else out[id] = { status: map.get(id)?.status ?? "offline", lastSeenAt: map.get(id)?.lastSeenAt?.toISOString() ?? null };
  }
  return out;
}

export async function groupPresence(groupId: string) {
  const members = await GroupMember.find({ group: groupId, status: "joined" }).select("user").lean();
  return publicPresence(members.map((m) => String(m.user)));
}
