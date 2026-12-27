import { Types } from "mongoose";
import { Channel } from "../models/Channel.js";
import { ChatMessage } from "../models/ChatMessage.js";
import { GroupMember } from "../models/Group.js";
import { Mute } from "../models/Moderation.js";
import type { IUser } from "../models/User.js";
import { isSpammyRecent, slugify } from "@nexora/shared";
import { notify } from "./notificationService.js";
import { answerMention, mentionsAi } from "./communityAi.js";
import { publicUser, findBlockedPair, assertCanChat, screenOrThrow, rateLimitChat, canModerate, resolveUserByUsernameOrId } from "./communityHelpers.js";

export type Scope = { type: "channel" | "group"; id: string };

export function scopeQuery(scope: Scope): Record<string, unknown> {
  return scope.type === "channel" ? { channel: new Types.ObjectId(scope.id) } : { group: new Types.ObjectId(scope.id) };
}

/**
 * The public community is one channel: GLOBAL NEXORA. Older databases may still
 * hold the previous topic channels, so we archive anything that is not the
 * global room and create it when missing. Idempotent, safe to call on every read.
 */
export async function ensureGlobalChannel() {
  const { GLOBAL_CHANNEL } = await import("@nexora/shared");
  const channel = await Channel.findOneAndUpdate(
    { slug: GLOBAL_CHANNEL.slug },
    {
      $setOnInsert: {
        ...GLOBAL_CHANNEL,
        position: 1,
        status: "active",
        moderators: [],
      },
    },
    { upsert: true, new: true },
  );
  const stale = await Channel.countDocuments({ _id: { $ne: channel._id }, status: "active" });
  if (stale) await Channel.updateMany({ _id: { $ne: channel._id }, status: "active" }, { $set: { status: "archived" } });
  return channel;
}

export async function listChannels() {
  await ensureGlobalChannel();
  return Channel.find({ status: "active" }).sort({ position: 1, name: 1 }).lean();
}

export async function getChannel(id: string) {
  const channel = await Channel.findById(id);
  if (!channel) throw Object.assign(new Error("Channel not found"), { status: 404 });
  return channel;
}

export async function createChannel(me: IUser, data: { name: string; description?: string; category?: string; rules?: string }) {
  if (!canModerate(me)) throw Object.assign(new Error("Only moderators can create channels"), { status: 403 });
  let slug = slugify(data.name) || "channel";
  let candidate = slug;
  let n = 2;
  while (await Channel.countDocuments({ slug: candidate })) candidate = `${slug}-${n++}`;
  return Channel.create({
    name: data.name.trim(), slug: candidate, description: data.description ?? "",
    category: data.category ?? "general", rules: data.rules ?? "",
    position: (await Channel.countDocuments()) + 1, createdBy: me._id,
  });
}

export async function updateChannel(me: IUser, id: string, data: Record<string, unknown>) {
  if (!canModerate(me)) throw Object.assign(new Error("Only moderators can edit channels"), { status: 403 });
  const allowed: Record<string, unknown> = {};
  for (const k of ["name", "description", "category", "rules", "status", "position"]) if (data[k] !== undefined) allowed[k] = data[k];
  const channel = await Channel.findByIdAndUpdate(id, { $set: allowed }, { new: true });
  if (!channel) throw Object.assign(new Error("Channel not found"), { status: 404 });
  return channel;
}

export async function addModerator(me: IUser, channelId: string, identifier: string) {
  if (!canModerate(me)) throw Object.assign(new Error("Only moderators can manage channel moderators"), { status: 403 });
  const target = await resolveUserByUsernameOrId(identifier);
  const channel = await Channel.findById(channelId);
  if (!channel) throw Object.assign(new Error("Channel not found"), { status: 404 });
  if (!channel.moderators.some((m) => String(m) === String(target._id))) channel.moderators.push(target._id);
  await channel.save();
  return channel;
}

export async function removeModerator(me: IUser, channelId: string, identifier: string) {
  if (!canModerate(me)) throw Object.assign(new Error("Only moderators can manage channel moderators"), { status: 403 });
  const target = await resolveUserByUsernameOrId(identifier);
  const channel = await Channel.findById(channelId);
  if (!channel) throw Object.assign(new Error("Channel not found"), { status: 404 });
  channel.moderators = channel.moderators.filter((m) => String(m) !== String(target._id));
  await channel.save();
  return channel;
}

/**
 * Columns every chat author needs. `verified` and `role` are here on purpose:
 * without them only freshly-sent messages showed the green tick, and history
 * looked unverified.
 */
const AUTHOR_FIELDS = "username displayName avatarUrl country totalXp currentStreak privacy verified role";

export function serializeMessage(d: any) {
  const reactions: Record<string, string[]> = {};
  for (const r of d.reactions ?? []) {
    (reactions[r.emoji] ??= []).push(String(r.user));
  }
  return {
    id: String(d._id),
    scopeType: d.channel ? "channel" : "group",
    scopeId: String(d.channel ?? d.group ?? ""),
    author: publicUser(d.author),
    content: d.content,
    kind: d.kind ?? "text",
    replyTo: d.replyTo ? String(d.replyTo) : null,
    poll: d.poll ? {
      question: d.poll.question,
      options: d.poll.options.map((o: any) => ({ text: o.text, votes: o.votes?.length ?? 0, votedBy: (o.votes ?? []).map(String) })),
    } : null,
    resource: d.resource ?? null,
    reactions,
    pinned: !!d.pinned,
    deleted: !!d.deleted,
    createdAt: d.createdAt,
  };
}

async function notifyMentionsAndReplies(scope: Scope, doc: any, me: IUser) {
  try {
    const mentions = doc.content.match(/@([A-Za-z0-9_]{3,24})/g) ?? [];
    for (const m of mentions.slice(0, 3)) {
      const { User } = await import("../models/User.js");
      const target = await User.findOne({ username: m.slice(1).toLowerCase() }).lean();
      if (target && String(target._id) !== String(me._id)) {
        void notify(String(target._id), "mention", "You were mentioned", `${me.displayName} mentioned you`, { link: scope.type === "channel" ? `/community/chat/${scope.id}` : `/groups/${scope.id}`, entityType: "chat_message", entityId: String(doc._id) });
      }
    }
    if (doc.replyTo) {
      const parent = await ChatMessage.findById(doc.replyTo).lean();
      if (parent && String(parent.author) !== String(me._id)) {
        void notify(String(parent.author), "reply", "Someone replied to you", `${me.displayName} replied to your message`, { link: scope.type === "channel" ? `/community/chat/${scope.id}` : `/groups/${scope.id}`, entityType: "chat_message", entityId: String(doc._id) });
      }
    }
  } catch { /* notifications are non-critical */ }
}

async function loadAndPopulate(id: Types.ObjectId) {
  return ChatMessage.findById(id).populate("author", AUTHOR_FIELDS).lean();
}

export async function sendMessage(me: IUser, scope: Scope, data: { content: string; replyTo?: string; kind?: string; resource?: { name: string; url: string; kind: string } }) {
  await assertCanChat(me);
  await assertScopeAccess(me, scope);
  if (!rateLimitChat(String(me._id))) throw Object.assign(new Error("You are sending messages too quickly. Please slow down."), { status: 429 });
  const recent = await ChatMessage.find(scopeQuery(scope)).sort({ createdAt: -1 }).limit(10).lean();
  if (isSpammyRecent(recent.map((r) => ({ createdAt: r.createdAt! })), 60_000, 6)) throw Object.assign(new Error("You are posting too often. Please wait a moment before posting again."), { status: 429 });
  const kind = data.kind ?? "text";
  const content = (data.content ?? "").trim();
  const mediaKind = kind === "resource" || kind === "image" || kind === "voice";
  if (!content && !(mediaKind && data.resource)) throw Object.assign(new Error("Write a message or attach something first"), { status: 400 });
  if (mediaKind && !data.resource) throw Object.assign(new Error("This message needs an attachment"), { status: 400 });
  screenOrThrow(content || data.resource?.name || kind);
  if (scope.type === "channel") {
    const channel = await Channel.findById(scope.id);
    if (!channel || channel.status === "archived") throw Object.assign(new Error("Channel not found or archived"), { status: 404 });
  } else {
    const membership = await GroupMember.findOne({ group: scope.id, user: me._id, status: "joined" }).lean();
    if (!membership) throw Object.assign(new Error("You must be an active member to post in this group"), { status: 403 });
  }
  if (data.replyTo) {
    const parent = await ChatMessage.findOne({ _id: data.replyTo, ...scopeQuery(scope) });
    if (!parent) throw Object.assign(new Error("Reply target not found"), { status: 404 });
    if (await findBlockedPair(me._id, parent.author)) throw Object.assign(new Error("You cannot reply to this message"), { status: 403 });
  }
  if (data.resource && !mediaKind) throw Object.assign(new Error("Attachments require an attachment message type"), { status: 400 });
  const doc = await ChatMessage.create({
    ...scopeQuery(scope), author: me._id, content: content.slice(0, 2000),
    kind, replyTo: data.replyTo ? new Types.ObjectId(data.replyTo) : undefined,
    resource: data.resource ? { name: data.resource.name.slice(0, 200), url: data.resource.url.slice(0, 500), kind: data.resource.kind ?? "link" } : undefined,
  });
  const populated = await loadAndPopulate(doc._id);
  void notifyMentionsAndReplies(scope, doc, me);
  if (kind === "text" && mentionsAi(content)) {
    void answerMention(scope, content, me.displayName ?? me.username ?? "A student");
  }
  return serializeMessage(populated);
}

export async function createPoll(me: IUser, scope: Scope, data: { question: string; options: string[] }) {
  await assertCanChat(me);
  await assertScopeAccess(me, scope);
  screenOrThrow(data.question + " " + data.options.join(" "));
  if (data.options.length < 2 || data.options.length > 6) throw Object.assign(new Error("Polls need between 2 and 6 options"), { status: 400 });
  if (scope.type === "channel") {
    const channel = await Channel.findById(scope.id);
    if (!channel || channel.status === "archived") throw Object.assign(new Error("Channel not found or archived"), { status: 404 });
  } else {
    const membership = await GroupMember.findOne({ group: scope.id, user: me._id, status: "joined" }).lean();
    if (!membership) throw Object.assign(new Error("You must be an active member to post in this group"), { status: 403 });
  }
  const doc = await ChatMessage.create({
    ...scopeQuery(scope), author: me._id, content: data.question, kind: "poll",
    poll: { question: data.question, options: data.options.map((text) => ({ text, votes: [] })) },
  });
  return serializeMessage(await loadAndPopulate(doc._id));
}

export async function listMessages(scope: Scope, opts: { before?: string; limit?: number }) {
  const limit = Math.max(1, Math.min(opts.limit ?? 30, 50));
  const query: Record<string, unknown> = { ...scopeQuery(scope), deleted: false };
  if (opts.before) {
    const before = new Date(opts.before);
    if (Number.isNaN(before.getTime())) throw Object.assign(new Error("Invalid message cursor"), { status: 400 });
    query.createdAt = { $lt: before };
  }
  const docs = await ChatMessage.find(query).sort({ createdAt: -1 }).limit(limit)
    .populate("author", AUTHOR_FIELDS).lean();
  return { messages: docs.reverse().map((d: any) => serializeMessage(d)), hasMore: docs.length === limit };
}

export async function pinnedMessages(scope: Scope) {
  const docs = await ChatMessage.find({ ...scopeQuery(scope), pinned: true, deleted: false }).sort({ createdAt: -1 }).limit(20)
    .populate("author", AUTHOR_FIELDS).lean();
  return docs.map((d: any) => serializeMessage(d));
}

export async function assertCanReadScope(me: IUser, scope: Scope) {
  await assertScopeAccess(me, scope);
}

export async function reactToMessage(me: IUser, scope: Scope, messageId: string, emoji: string) {
  await assertCanChat(me);
  const doc = await ChatMessage.findOne({ _id: messageId, ...scopeQuery(scope), deleted: false });
  if (!doc) throw Object.assign(new Error("Message not found"), { status: 404 });
  await assertScopeAccess(me, scope);
  if (await findBlockedPair(me._id, doc.author)) throw Object.assign(new Error("You cannot react to this message"), { status: 403 });
  const existingIdx = doc.reactions.findIndex((r) => r.emoji === emoji && String(r.user) === String(me._id));
  if (existingIdx >= 0) doc.reactions.splice(existingIdx, 1);
  else doc.reactions.push({ user: me._id, emoji });
  await doc.save();
  if (String(doc.author) !== String(me._id)) {
    void notify(String(doc.author), "reaction", "New reaction", `Someone reacted ${emoji} to your message`, { link: scope.type === "channel" ? `/community/chat/${scope.id}` : `/groups/${scope.id}`, entityType: "chat_message", entityId: messageId });
  }
  return serializeMessage(await loadAndPopulate(doc._id));
}

export async function votePoll(me: IUser, scope: Scope, messageId: string, optionIndex: number) {
  await assertCanChat(me);
  await assertScopeAccess(me, scope);
  const doc = await ChatMessage.findOne({ _id: messageId, ...scopeQuery(scope), kind: "poll" });
  if (!doc?.poll) throw Object.assign(new Error("Poll not found"), { status: 404 });
  const opt = doc.poll.options[optionIndex];
  if (!opt) throw Object.assign(new Error("Poll option not found"), { status: 404 });
  if (doc.poll.options.some((o) => o.votes.some((v) => String(v) === String(me._id)))) throw Object.assign(new Error("You have already voted in this poll"), { status: 409 });
  opt.votes.push(me._id);
  await doc.save();
  return serializeMessage(await loadAndPopulate(doc._id));
}

export async function togglePin(me: IUser, scope: Scope, messageId: string) {
  await assertScopeAccess(me, scope);
  const doc = await ChatMessage.findOne({ _id: messageId, ...scopeQuery(scope) });
  if (!doc) throw Object.assign(new Error("Message not found"), { status: 404 });
  let allowed = canModerate(me);
  if (scope.type === "channel") {
    const channel = await Channel.findById(scope.id);
    allowed = allowed || !!channel?.moderators.some((m) => String(m) === String(me._id));
  } else {
    const membership = await GroupMember.findOne({ group: scope.id, user: me._id, status: "joined" }).lean();
    allowed = allowed || membership?.role === "owner" || membership?.role === "moderator";
  }
  if (!allowed) throw Object.assign(new Error("Only moderators can pin messages"), { status: 403 });
  doc.pinned = !doc.pinned;
  doc.pinnedBy = me._id;
  await doc.save();
  return { pinned: doc.pinned };
}

export async function deleteMessage(me: IUser, scope: Scope, messageId: string) {
  await assertScopeAccess(me, scope);
  const doc = await ChatMessage.findOne({ _id: messageId, ...scopeQuery(scope) });
  if (!doc) throw Object.assign(new Error("Message not found"), { status: 404 });
  const isAuthor = String(doc.author) === String(me._id);
  if (!isAuthor && !canModerate(me)) throw Object.assign(new Error("You cannot delete this message"), { status: 403 });
  doc.deleted = true;
  doc.content = "[message removed]";
  await doc.save();
  return { ok: true };
}

async function assertScopeAccess(me: IUser, scope: Scope) {
  if (scope.type === "group") {
    const membership = await GroupMember.findOne({ group: scope.id, user: me._id, status: "joined" }).lean();
    if (!membership) throw Object.assign(new Error("You must be an active member of this group"), { status: 403 });
    return;
  }
  const channel = await Channel.findById(scope.id).lean();
  if (!channel || channel.status === "archived") throw Object.assign(new Error("Channel not found or archived"), { status: 404 });
}

export async function muteUser(me: IUser, username: string, hours: number, channelId?: string, reason?: string) {
  if (!canModerate(me)) throw Object.assign(new Error("Only moderators can mute users"), { status: 403 });
  const target = await resolveUserByUsernameOrId(username);
  if (String(target._id) === String(me._id)) throw Object.assign(new Error("You cannot mute yourself"), { status: 400 });
  await Mute.findOneAndUpdate(
    { user: target._id, expiresAt: { $gt: new Date() } },
    { $set: { moderator: me._id, user: target._id, channel: channelId ? new Types.ObjectId(channelId) : undefined, expiresAt: new Date(Date.now() + hours * 3_600_000), reason: reason ?? "" } },
    { upsert: true, new: true },
  );
  return { ok: true };
}
