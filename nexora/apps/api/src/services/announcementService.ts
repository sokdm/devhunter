import { Types } from "mongoose";
import { Announcement, PushSubscription } from "../models/Gamification.js";
import { User } from "../models/User.js";
import { GroupMember } from "../models/Group.js";
import { notify } from "./notificationService.js";

async function resolveAudience(audience: { type: string; country?: string; groupId?: string; userIds?: string[] }) {
  if (audience.type === "country" && audience.country) return User.find({ country: audience.country, status: "active" }).select("_id").limit(5000).lean();
  if (audience.type === "group" && audience.groupId) {
    const members = await GroupMember.find({ group: audience.groupId, status: "joined" }).select("user").lean();
    return members.map((m) => ({ _id: m.user }));
  }
  if (audience.type === "users" && audience.userIds?.length) return User.find({ _id: { $in: audience.userIds.map((id) => new Types.ObjectId(id)) }, status: "active" }).select("_id").lean();
  return User.find({ status: "active" }).select("_id").limit(5000).lean();
}

export async function createAnnouncement(admin: { _id: Types.ObjectId }, data: any) {
  const scheduledAt = data.scheduledAt ? new Date(data.scheduledAt) : undefined;
  return Announcement.create({
    title: data.title, body: data.body, audience: data.audience,
    scheduledAt, status: scheduledAt && scheduledAt.getTime() > Date.now() ? "scheduled" : "draft",
    createdBy: admin._id,
  });
}

export async function sendAnnouncement(id: string) {
  const announcement = await Announcement.findById(id);
  if (!announcement) throw Object.assign(new Error("Announcement not found"), { status: 404 });
  if (announcement.status === "sent") return announcement;
  const recipients = await resolveAudience(announcement.audience as any);
  for (const r of recipients) {
    // notify() respects the recipient's notification preferences.
    void notify(String(r._id), "community_update", announcement.title, announcement.body, { link: "/notifications", entityType: "announcement", entityId: String(announcement._id) });
  }
  await pushToAudience(announcement, recipients);
  announcement.status = "sent";
  announcement.sentAt = new Date();
  announcement.recipients = recipients.length;
  await announcement.save();
  return announcement;
}

async function pushToAudience(announcement: any, recipients: { _id: Types.ObjectId }[]) {
  const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = await import("../config/env.js").then((m) => m.default);
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) return; // honest: no push until VAPID keys are configured
  try {
    const webpush = await import("web-push").catch(() => null);
    if (!webpush) return;
    webpush.default.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
    const subs = await PushSubscription.find({ user: { $in: recipients.map((r) => r._id) } }).lean();
    for (const sub of subs) {
      await webpush.default.sendNotification(
        { endpoint: sub.endpoint, keys: sub.keys } as any,
        JSON.stringify({ title: announcement.title, body: announcement.body, url: "/notifications" }),
      ).catch(() => undefined);
    }
  } catch { /* push is best-effort; in-app delivery already happened */ }
}

export async function listAnnouncements() {
  return Announcement.find().sort({ createdAt: -1 }).limit(50).lean();
}

export async function savePushSubscription(userId: string, subscription: { endpoint: string; keys: { p256dh: string; auth: string } }) {
  return PushSubscription.findOneAndUpdate(
    { endpoint: subscription.endpoint },
    { $set: { user: new Types.ObjectId(userId), keys: subscription.keys } },
    { upsert: true, new: true },
  );
}
