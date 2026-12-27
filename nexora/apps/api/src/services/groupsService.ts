import { Types } from "mongoose";
import { Group, GroupMember } from "../models/Group.js";
import { Quiz } from "../models/Quiz.js";
import type { IUser } from "../models/User.js";
import { canManageGroup, canJoinGroup, slugify } from "@nexora/shared";
import { notify } from "./notificationService.js";
import { publicUser, findBlockedPair, assertCanChat, resolveUserByUsernameOrId } from "./communityHelpers.js";

async function loadGroup(id: string) {
  const g = await Group.findById(id);
  if (!g) throw Object.assign(new Error("Group not found"), { status: 404 });
  return g;
}

async function memberOf(groupId: string, userId: Types.ObjectId | string) {
  return GroupMember.findOne({ group: groupId, user: userId }).lean();
}

export async function uniqueSlug(base: string) {
  let slug = slugify(base) || "group";
  let candidate = slug;
  let n = 2;
  while (await Group.countDocuments({ slug: candidate })) candidate = `${slug}-${n++}`;
  return candidate;
}

export async function createGroup(me: IUser, data: { name: string; description?: string; avatarUrl?: string; category?: string; subject?: string; visibility: "public" | "private"; joinPolicy: "open" | "request" | "invite_only"; rules?: string }) {
  const group = await Group.create({
    name: data.name.trim(), description: data.description?.trim() ?? "", avatarUrl: data.avatarUrl ?? undefined,
    category: data.category ?? "academic", subject: data.subject, visibility: data.visibility,
    joinPolicy: data.joinPolicy, rules: data.rules ?? "", slug: await uniqueSlug(data.name),
    owner: me._id, memberCount: 1,
  });
  await GroupMember.create({ group: group._id, user: me._id, role: "owner", status: "joined", joinedAt: new Date() });
  return group;
}

export async function getGroup(me: IUser, id: string) {
  const group = await loadGroup(id);
  const member = await memberOf(id, me._id);
  const isJoined = member?.status === "joined";
  if (group.visibility === "private" && !isJoined) throw Object.assign(new Error("This is a private group. Ask a member for an invitation."), { status: 403 });
  const members = await GroupMember.find({ group: group._id, status: "joined" })
    .populate("user", "username displayName avatarUrl country totalXp currentStreak privacy verified role").lean();
  return {
    group: { ...group.toObject(), avatar: group.avatarUrl ?? null },
    isMember: isJoined,
    myRole: member?.role ?? null,
    myStatus: member?.status ?? null,
    members: group.visibility !== "private" || isJoined ? members.map((m: any) => ({ user: publicUser(m.user), role: m.role, joinedAt: m.joinedAt })) : [],
  };
}

export async function listDiscover(opts: { category?: string; subject?: string; search?: string; visibility?: string; limit?: number }) {
  const q: Record<string, unknown> = { visibility: { $ne: "private" }, status: "active" };
  if (opts.visibility && opts.visibility !== "private") q.visibility = opts.visibility;
  if (opts.category) q.category = opts.category;
  if (opts.subject) q.subject = opts.subject;
  if (opts.search) {
    const safeSearch = opts.search.slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    q.$or = [{ name: { $regex: safeSearch, $options: "i" } }, { description: { $regex: safeSearch, $options: "i" } }];
  }
  return Group.find(q).sort({ memberCount: -1, updatedAt: -1 }).limit(Math.min(Math.max(opts.limit ?? 24, 1), 100)).lean();
}

export async function myGroups(me: IUser) {
  const memberships = await GroupMember.find({ user: me._id, status: "joined" }).populate("group").lean();
  return memberships.map((m: any) => ({ group: m.group, role: m.role }));
}

export async function joinGroup(me: IUser, id: string, note?: string) {
  const group = await loadGroup(id);
  if (group.status === "archived") throw Object.assign(new Error("This group is archived"), { status: 403 });
  const existing = await memberOf(id, me._id);
  const decision = canJoinGroup(group.visibility, group.joinPolicy, existing?.status === "joined", existing?.status === "invited");
  if (decision === "already_member") throw Object.assign(new Error("You are already a member"), { status: 409 });
  if (decision === "invite_required") throw Object.assign(new Error("This group only accepts members by invitation"), { status: 403 });
  if (decision === "request") {
    if (existing?.status === "pending") throw Object.assign(new Error("Join request already sent"), { status: 409 });
    await GroupMember.create({ group: group._id, user: me._id, role: "member", status: "pending", note: note?.slice(0, 500) });
    void notify(String(group.owner), "group_join_request", "New join request", `${me.displayName} requested to join ${group.name}`, { link: `/groups/${group._id}`, entityType: "group", entityId: String(group._id) });
    return { status: "pending" };
  }
  await GroupMember.create({ group: group._id, user: me._id, role: "member", status: "joined", joinedAt: new Date() });
  await Group.updateOne({ _id: group._id }, { $inc: { memberCount: 1 } });
  return { status: "joined" };
}

export async function inviteMember(me: IUser, id: string, identifier: string) {
  const group = await loadGroup(id);
  const myMembership = await memberOf(id, me._id);
  if (!myMembership || !canManageGroup(myMembership.role, "invite")) throw Object.assign(new Error("You do not have permission to invite members to this group"), { status: 403 });
  const target = await resolveUserByUsernameOrId(identifier);
  if (await findBlockedPair(me._id, target._id)) throw Object.assign(new Error("You cannot invite this user"), { status: 403 });
  if (await memberOf(id, target._id)) throw Object.assign(new Error("User is already a member or has a pending invitation"), { status: 409 });
  await GroupMember.create({ group: group._id, user: target._id, role: "member", status: "invited", invitedBy: me._id });
  void notify(String(target._id), "group_invite", "Group invitation", `${me.displayName} invited you to join ${group.name}`, { link: `/groups/${group._id}`, entityType: "group", entityId: String(group._id) });
  return { ok: true };
}

export async function respondInvitation(me: IUser, id: string, accept: boolean) {
  const membership = await GroupMember.findOne({ group: id, user: me._id, status: "invited" });
  if (!membership) throw Object.assign(new Error("Invitation not found"), { status: 404 });
  if (accept) {
    membership.status = "joined";
    membership.joinedAt = new Date();
    await membership.save();
    await Group.updateOne({ _id: id }, { $inc: { memberCount: 1 } });
  } else {
    await GroupMember.deleteOne({ _id: membership._id });
  }
  return { ok: true };
}

export async function respondJoinRequest(me: IUser, id: string, userId: string, accept: boolean) {
  const membership = await GroupMember.findOne({ group: id, user: userId, status: "pending" });
  if (!membership) throw Object.assign(new Error("Join request not found"), { status: 404 });
  const myMembership = await memberOf(id, me._id);
  if (!myMembership || !canManageGroup(myMembership.role, "moderate")) throw Object.assign(new Error("You do not have permission to approve join requests in this group"), { status: 403 });
  if (accept) {
    membership.status = "joined";
    membership.joinedAt = new Date();
    await membership.save();
    await Group.updateOne({ _id: id }, { $inc: { memberCount: 1 } });
    void notify(userId, "group_membership", "Join request approved", "Your request to join the group was approved", { link: `/groups/${id}`, entityType: "group", entityId: id });
  } else {
    await GroupMember.deleteOne({ _id: membership._id });
  }
  return { ok: true };
}

export async function setMemberRole(me: IUser, id: string, userId: string, role: string) {
  if (!["owner", "moderator", "member"].includes(role)) throw Object.assign(new Error("Invalid role"), { status: 400 });
  const group = await loadGroup(id);
  const myMembership = await memberOf(id, me._id);
  if (myMembership?.role !== "owner") throw Object.assign(new Error("Only the group owner can change member roles"), { status: 403 });
  if (String(group.owner) === userId && role !== "owner") throw Object.assign(new Error("The owner role cannot be taken away"), { status: 400 });
  const target = await GroupMember.findOne({ group: id, user: userId, status: "joined" });
  if (!target) throw Object.assign(new Error("Member not found"), { status: 404 });
  target.role = role as "owner" | "moderator" | "member";
  await target.save();
  return { ok: true };
}

export async function removeMember(me: IUser, id: string, userId: string) {
  const group = await loadGroup(id);
  const myMembership = await memberOf(id, me._id);
  if (!myMembership || !canManageGroup(myMembership.role, "remove")) throw Object.assign(new Error("You do not have permission to remove members from this group"), { status: 403 });
  if (String(group.owner) === userId) throw Object.assign(new Error("The owner cannot be removed"), { status: 400 });
  const target = await GroupMember.findOne({ group: id, user: userId });
  if (!target) throw Object.assign(new Error("Member not found"), { status: 404 });
  if (target.status === "joined") await Group.updateOne({ _id: id }, { $inc: { memberCount: -1 } });
  await GroupMember.deleteOne({ _id: target._id });
  return { ok: true };
}

export async function leaveGroup(me: IUser, id: string) {
  const group = await loadGroup(id);
  if (String(group.owner) === String(me._id)) throw Object.assign(new Error("The owner cannot leave. Archive the group instead."), { status: 400 });
  const membership = await GroupMember.findOne({ group: id, user: me._id });
  if (!membership) throw Object.assign(new Error("You are not a member of this group"), { status: 404 });
  if (membership.status === "joined") await Group.updateOne({ _id: id }, { $inc: { memberCount: -1 } });
  await GroupMember.deleteOne({ _id: membership._id });
  return { ok: true };
}

export async function updateGroup(me: IUser, id: string, data: Record<string, unknown>) {
  const myMembership = await memberOf(id, me._id);
  if (!myMembership || !canManageGroup(myMembership.role, "edit")) throw Object.assign(new Error("You do not have permission to edit this group"), { status: 403 });
  const allowed: Record<string, unknown> = {};
  for (const key of ["name", "description", "category", "subject", "avatarUrl", "visibility", "joinPolicy", "rules", "status"]) {
    if (data[key] !== undefined) allowed[key] = data[key];
  }
  const group = await Group.findByIdAndUpdate(id, { $set: allowed }, { new: true });
  if (!group) throw Object.assign(new Error("Group not found"), { status: 404 });
  return group;
}

export async function archiveGroup(me: IUser, id: string) {
  const myMembership = await memberOf(id, me._id);
  if (myMembership?.role !== "owner") throw Object.assign(new Error("Only the group owner can archive the group"), { status: 403 });
  const group = await Group.findByIdAndUpdate(id, { $set: { status: "archived" } }, { new: true });
  if (!group) throw Object.assign(new Error("Group not found"), { status: 404 });
  return group;
}

export async function assertCanPostInGroup(me: IUser, groupId: string) {
  await assertCanChat(me);
  const membership = await memberOf(groupId, me._id);
  if (!membership || membership.status !== "joined") throw Object.assign(new Error("You must be an active member to post in this group"), { status: 403 });
  return membership;
}

export async function createGroupQuiz(me: IUser, groupId: string, data: { title: string; description?: string; subject?: string; questionIds: string[]; timeLimitSeconds?: number; passMark?: number }) {
  const membership = await assertCanPostInGroup(me, groupId);
  if (membership.role === "member") throw Object.assign(new Error("Only group moderators or the owner can create group quizzes"), { status: 403 });
  if (!data.questionIds.length) throw Object.assign(new Error("Select at least one question"), { status: 400 });
  const ids = [...new Set(data.questionIds)];
  const published = await import("../models/Question.js").then(({ Question }) => Question.countDocuments({ _id: { $in: ids }, status: "published" }));
  if (published !== ids.length) throw Object.assign(new Error("Every group quiz question must be published"), { status: 400 });
  const quiz = await Quiz.create({
    title: data.title, description: data.description ?? "", subject: data.subject ?? "General", group: new Types.ObjectId(groupId),
    type: "practice", status: "published", timeLimitSeconds: data.timeLimitSeconds ?? 600,
    passMark: data.passMark ?? 50, questionCount: ids.length, createdBy: me._id,
    questionIds: ids.map((q) => new Types.ObjectId(q)),
  });
  return quiz;
}

export async function listGroupQuizzes(groupId: string) {
  return Quiz.find({ group: groupId }).sort({ createdAt: -1 }).limit(20).lean();
}
