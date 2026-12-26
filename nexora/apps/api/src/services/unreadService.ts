import { ChatRead } from "../models/ChatRead.js";
import { Channel } from "../models/Channel.js";
import { ChatMessage } from "../models/ChatMessage.js";
import { Group, GroupMember } from "../models/Group.js";

const MAX_SCOPES = 40;

export interface UnreadEntry {
  scopeType: "channel" | "group";
  scope: string;
  name: string;
  unread: number;
  lastMessageAt?: string;
}

/**
 * Unread counts per room, derived from `ChatRead`. Only rooms the student can
 * actually read are considered, and the number of scopes is bounded so the
 * sidebar badge stays cheap even for someone in dozens of groups.
 */
export async function unreadSummary(userId: string): Promise<{ total: number; rooms: UnreadEntry[] }> {
  const memberships = await GroupMember.find({ user: userId, status: "joined" }).select("group").limit(MAX_SCOPES).lean();
  const groupIds = memberships.map((member) => member.group);

  const [channels, groups] = await Promise.all([
    Channel.find({ status: "active" }).sort({ position: 1 }).limit(MAX_SCOPES).select("name").lean(),
    groupIds.length ? Group.find({ _id: { $in: groupIds } }).select("name").lean() : Promise.resolve([]),
  ]);

  const reads = await ChatRead.find({ user: userId }).lean();
  const readMap = new Map(reads.map((read) => [`${read.scopeType}:${String(read.scope)}`, read.lastReadAt]));

  const scopes: { scopeType: "channel" | "group"; scope: string; name: string }[] = [
    ...channels.map((channel) => ({ scopeType: "channel" as const, scope: String(channel._id), name: channel.name })),
    ...groups.map((group) => ({ scopeType: "group" as const, scope: String(group._id), name: group.name })),
  ];

  const rooms: UnreadEntry[] = await Promise.all(
    scopes.map(async (scope) => {
      const since = readMap.get(`${scope.scopeType}:${scope.scope}`);
      const filter: Record<string, unknown> = {
        [scope.scopeType]: scope.scope,
        author: { $ne: userId },
        deleted: { $ne: true },
        ...(since ? { createdAt: { $gt: since } } : { createdAt: { $gt: new Date(Date.now() - 30 * 24 * 3_600_000) } }),
      };
      const [unread, last] = await Promise.all([
        ChatMessage.countDocuments(filter),
        ChatMessage.findOne({ [scope.scopeType]: scope.scope, deleted: { $ne: true } }).sort({ createdAt: -1 }).select("createdAt").lean(),
      ]);
      return {
        ...scope,
        unread,
        lastMessageAt: last?.createdAt ? new Date(last.createdAt).toISOString() : undefined,
      };
    }),
  );

  const visible = rooms.filter((room) => room.unread > 0);
  return { total: visible.reduce((sum, room) => sum + room.unread, 0), rooms: visible };
}

/** Marks a room as read up to now. Idempotent. */
export async function markRoomRead(userId: string, scopeType: "channel" | "group", scope: string): Promise<{ lastReadAt: Date }> {
  const doc = await ChatRead.findOneAndUpdate(
    { user: userId, scopeType, scope },
    { $set: { lastReadAt: new Date() } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  ).lean();
  return { lastReadAt: doc!.lastReadAt };
}
