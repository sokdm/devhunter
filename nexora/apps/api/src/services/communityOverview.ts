import { Types } from "mongoose";
import { User } from "../models/User.js";
import { ChatMessage } from "../models/ChatMessage.js";
import { Presence } from "../models/Presence.js";
import { listChannels } from "./chatService.js";
import { NEXORA_AI_USERNAME } from "./nxAiUser.js";

const ONLINE_WINDOW_MS = 5 * 60 * 1000;

export interface OverviewAnnouncement {
  id: string;
  content: string;
  createdAt: Date;
  channelId: string | null;
  channelName: string | null;
  pinned: boolean;
}

/**
 * Public community facts shown at the top of the community hub: how many
 * students are online right now, how big the community is, and the latest
 * official announcements written by the verified Nexora AI account.
 */
export async function communityOverview() {
  const since = new Date(Date.now() - ONLINE_WINDOW_MS);
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [channels, onlineNow, members, messagesToday, newToday, ai] = await Promise.all([
    listChannels(),
    Presence.countDocuments({ status: "online", lastSeenAt: { $gte: since } }),
    User.countDocuments({ status: "active" }),
    ChatMessage.countDocuments({ deleted: false, createdAt: { $gte: startOfDay } }),
    User.countDocuments({ status: "active", createdAt: { $gte: startOfDay } }),
    User.findOne({ username: NEXORA_AI_USERNAME }).select("_id").lean(),
  ]);

  let announcements: OverviewAnnouncement[] = [];
  if (ai?._id) {
    const rows = await ChatMessage.find({ author: ai._id, deleted: false, kind: { $in: ["text", "image", "resource"] } })
      .sort({ pinned: -1, createdAt: -1 })
      .limit(4)
      .populate("channel", "name slug")
      .lean();
    announcements = rows.map((row: any) => ({
      id: String(row._id),
      content: row.content,
      createdAt: row.createdAt,
      channelId: row.channel?._id ? String(row.channel._id) : null,
      channelName: row.channel?.name ?? null,
      pinned: Boolean(row.pinned),
    }));
  }

  return {
    onlineNow,
    members,
    channels: channels.length,
    messagesToday,
    newMembersToday: newToday,
    announcements,
    generatedAt: new Date(),
  };
}

export async function markOnline(userId: string) {
  if (!Types.ObjectId.isValid(userId)) return;
  await Presence.updateOne(
    { user: new Types.ObjectId(userId) },
    { $set: { status: "online", lastSeenAt: new Date() } },
    { upsert: true },
  );
}
