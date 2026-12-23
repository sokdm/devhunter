import { Types } from "mongoose";
import { Report, Block, Mute, Warning, AuditLog, Appeal } from "../models/Moderation.js";
import { ChatMessage } from "../models/ChatMessage.js";
import { User } from "../models/User.js";
import type { IUser } from "../models/User.js";
import { notify } from "./notificationService.js";
import { canModerate, resolveUserByUsernameOrId } from "./communityHelpers.js";

export const AuditActions = {
  REPORT_RESOLVE: "report.resolve",
  USER_WARN: "user.warn",
  USER_MUTE: "user.mute",
  USER_RESTRICT: "user.restrict",
  USER_SUSPEND: "user.suspend",
  APPEAL_RESOLVE: "appeal.resolve",
} as const;

export async function assertModerator(me: IUser) {
  if (!canModerate(me)) throw Object.assign(new Error("Moderator access required"), { status: 403 });
}

export async function audit(actor: Types.ObjectId, action: string, targetType: string, targetId: string, details?: Record<string, unknown>) {
  await AuditLog.create({ actor, action, targetType, targetId, details: details ?? {} });
}

export async function reportContent(me: IUser, data: { targetType: "message" | "user" | "group"; targetId: string; reason: string; details?: string }) {
  if (data.targetType === "message") {
    const msg = await ChatMessage.findById(data.targetId).lean();
    if (!msg) throw Object.assign(new Error("Message not found"), { status: 404 });
  }
  if (data.targetType === "user" && !(await User.findById(data.targetId).lean())) throw Object.assign(new Error("User not found"), { status: 404 });
  const duplicate = await Report.countDocuments({ reporter: me._id, targetType: data.targetType, targetId: data.targetId, status: "open" });
  if (duplicate) throw Object.assign(new Error("You already have an open report for this content"), { status: 409 });
  return Report.create({
    reporter: me._id, targetType: data.targetType, targetId: data.targetId,
    reason: data.reason, details: data.details ?? "", status: "open",
  });
}

export async function listReports(me: IUser, opts: { status?: string; limit?: number }) {
  await assertModerator(me);
  return Report.find(opts.status ? { status: opts.status } : {}).sort({ createdAt: -1 }).limit(opts.limit ?? 50).populate("reporter", "username displayName avatarUrl").lean();
}

export async function resolveReport(me: IUser, reportId: string, resolution: "resolved" | "dismissed", note?: string) {
  await assertModerator(me);
  const report = await Report.findById(reportId);
  if (!report) throw Object.assign(new Error("Report not found"), { status: 404 });
  if (report.status === "resolved" || report.status === "dismissed") throw Object.assign(new Error("Report already resolved"), { status: 409 });
  report.status = resolution;
  report.reviewedBy = me._id;
  report.reviewedAt = new Date();
  await report.save();
  await audit(me._id, AuditActions.REPORT_RESOLVE, report.targetType, report.targetId, { reportId: String(report._id), resolution, note });
  return report;
}

export async function blockUser(me: IUser, username: string, reason?: string) {
  const target = await resolveUserByUsernameOrId(username);
  if (String(target._id) === String(me._id)) throw Object.assign(new Error("You cannot block yourself"), { status: 400 });
  await Block.findOneAndUpdate({ blocker: me._id, blocked: target._id }, { $set: { reason: reason ?? "" } }, { upsert: true, new: true });
  return { ok: true };
}

export async function unblockUser(me: IUser, username: string) {
  const target = await resolveUserByUsernameOrId(username);
  await Block.deleteOne({ blocker: me._id, blocked: target._id });
  return { ok: true };
}

export async function listBlocks(me: IUser) {
  return Block.find({ blocker: me._id }).populate("blocked", "username displayName avatarUrl").sort({ createdAt: -1 }).lean();
}

export async function warnUser(me: IUser, username: string, reason: string) {
  await assertModerator(me);
  const target = await resolveUserByUsernameOrId(username);
  const warning = await Warning.create({ user: target._id, issuedBy: me._id, reason, severity: "low" });
  await audit(me._id, AuditActions.USER_WARN, "user", String(target._id), { reason });
  void notify(String(target._id), "community_update", "Moderation warning", `A moderator warned you: ${reason}`, { link: "/moderation", entityType: "user", entityId: String(target._id) });
  return warning;
}

export async function restrictUser(me: IUser, username: string, hours: number, reason?: string) {
  await assertModerator(me);
  const target = await resolveUserByUsernameOrId(username);
  if (hours < 1 || hours > 168) throw Object.assign(new Error("Restriction must be between 1 and 168 hours"), { status: 400 });
  target.restrictedUntil = new Date(Date.now() + hours * 3_600_000);
  await target.save();
  await audit(me._id, AuditActions.USER_RESTRICT, "user", String(target._id), { hours, reason });
  return { ok: true };
}

export async function suspendUser(me: IUser, username: string, reason: string) {
  await assertModerator(me);
  const target = await resolveUserByUsernameOrId(username);
  target.status = "suspended";
  await target.save();
  await audit(me._id, AuditActions.USER_SUSPEND, "user", String(target._id), { reason });
  return { ok: true };
}

export async function fileAppeal(me: IUser, data: { message: string }) {
  const existing = await Appeal.findOne({ user: me._id, status: "open" });
  if (existing) throw Object.assign(new Error("You already have a pending appeal"), { status: 409 });
  return Appeal.create({ user: me._id, message: data.message, status: "open" });
}

export async function listAppeals(me: IUser) {
  await assertModerator(me);
  return Appeal.find().sort({ createdAt: 1 }).limit(50).populate("user", "username displayName avatarUrl").lean();
}

export async function resolveAppeal(me: IUser, appealId: string, decision: "accepted" | "rejected", note?: string) {
  await assertModerator(me);
  const appeal = await Appeal.findById(appealId);
  if (!appeal) throw Object.assign(new Error("Appeal not found"), { status: 404 });
  if (appeal.status !== "open") throw Object.assign(new Error("Appeal already resolved"), { status: 409 });
  appeal.status = decision === "accepted" ? "overturned" : "upheld";
  appeal.reviewedBy = me._id;
  await appeal.save();
  if (decision === "accepted") {
    await User.updateOne({ _id: appeal.user }, { $set: { status: "active" }, $unset: { restrictedUntil: "" } });
    await Mute.updateMany({ user: appeal.user, expiresAt: { $gt: new Date() } }, { $set: { expiresAt: new Date() } });
  }
  await audit(me._id, AuditActions.APPEAL_RESOLVE, "appeal", appealId, { decision, note });
  return appeal;
}

export async function auditLog(me: IUser, limit = 100) {
  await assertModerator(me);
  return AuditLog.find().sort({ createdAt: -1 }).limit(limit).populate("actor", "username displayName").lean();
}
