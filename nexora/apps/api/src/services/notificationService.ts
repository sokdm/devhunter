import { Notification, NotificationPrefs } from "../models/Notification.js";

const PREF_KEY: Record<string, keyof INotifPrefs> = {
  daily_goal: "dailyGoals", incomplete_lesson: "incompleteLessons", new_course: "newCourses",
  exam_schedule: "examSchedules", exam_result: "examResults", revision: "revision", ai_update: "aiUpdates",
  friend_request: "friendRequests", friend_accepted: "friendRequests",
  group_invite: "groupActivity", group_join_request: "groupActivity", group_membership: "groupActivity",
  mention: "repliesAndReactions", reply: "repliesAndReactions", reaction: "repliesAndReactions",
  moderator_announcement: "announcements", community_update: "announcements",
};
interface INotifPrefs { dailyGoals: boolean; incompleteLessons: boolean; newCourses: boolean; examSchedules: boolean; examResults: boolean; revision: boolean; aiUpdates: boolean; friendRequests: boolean; groupActivity: boolean; repliesAndReactions: boolean; announcements: boolean }

export async function notify(userId: string, type: string, title: string, body: string, data: Record<string, unknown> = {}, dedupKey?: string) {
  const prefs = await NotificationPrefs.findOne({ user: userId }).lean();
  const key = PREF_KEY[type];
  if (prefs && key && prefs[key] === false) return null;
  try {
    return await Notification.create({ user: userId, type, title, body, data, dedupKey: dedupKey ? `${userId}:${dedupKey}` : undefined });
  } catch (err: unknown) {
    // Duplicate dedup key = already notified today for this item. Not an error.
    if ((err as { code?: number }).code === 11000) return null;
    throw err;
  }
}
export async function getPrefs(userId: string) {
  const prefs = await NotificationPrefs.findOneAndUpdate({ user: userId }, {}, { upsert: true, new: true, setDefaultsOnInsert: true }).lean();
  return prefs;
}
