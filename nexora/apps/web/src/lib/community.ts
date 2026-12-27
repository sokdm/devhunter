import { CLIENT_API_BASE, fetchWithSession } from "./api-base";
import { io, type Socket } from "socket.io-client";
import { api } from "./api";

export interface PublicUser {
  id: string; username: string; displayName: string; avatar?: string | null;
  country?: string | null; level: number; xp: number; streak: number;
  verified?: boolean; role?: string;
}

export interface Channel {
  _id: string; name: string; slug: string; description?: string; category?: string;
  rules?: string; status: string; position?: number; moderators?: string[];
}

export interface ChatMessageData {
  id: string; scopeType: "channel" | "group"; scopeId: string; author: PublicUser;
  content: string; kind: "text" | "poll" | "resource" | "image" | "voice" | "sticker"; replyTo?: string | null;
  poll?: { question: string; options: { text: string; votes: number; votedBy: string[] }[] } | null;
  resource?: { name: string; url: string; kind: string } | null;
  reactions: Record<string, string[]>; pinned: boolean; deleted: boolean; createdAt: string;
}

export interface GroupData {
  _id: string; name: string; slug?: string; description?: string; avatar?: string | null;
  category: string; subject?: string; visibility: "public" | "private";
  joinPolicy: "open" | "request" | "invite_only"; rules?: string; status: string;
  owner: string; memberCount: number;
}

const req = {
  get: <T>(p: string) => api.get<T>(p),
  post: <T>(p: string, body?: unknown) => api.post<T>(p, body),
  patch: <T>(p: string, body?: unknown) => api.patch<T>(p, body),
  del: <T>(p: string) => api.get<T>(p), // placeholder replaced below
};

export interface CommunityOverview {
  onlineNow: number;
  members: number;
  channels: number;
  messagesToday: number;
  newMembersToday: number;
  generatedAt: string;
  announcements: { id: string; content: string; createdAt: string; channelId: string | null; channelName: string | null; pinned: boolean }[];
}

export const communityApi = {
  overview: () => req.get<CommunityOverview>("/community/overview"),
  channels: () => req.get<Channel[]>("/community/channels"),
  unread: () => req.get<{ total: number; rooms: { scopeType: "channel" | "group"; scope: string; name: string; unread: number }[] }>("/community/unread"),
  markRead: (scopeType: "channel" | "group", scope: string) => req.post<{ lastReadAt: string }>("/community/read", { scopeType, scope }),
  createChannel: (body: { name: string; description?: string; category?: string; rules?: string }) => req.post<Channel>("/community/channels", body),
  updateChannel: (id: string, body: Record<string, unknown>) => req.patch<Channel>(`/community/channels/${id}`, body),
  addChannelModerator: (id: string, username: string) => req.post(`/community/channels/${id}/moderators`, { username }),
  removeChannelModerator: (id: string, username: string) => fetchJson(`/community/channels/${id}/moderators/${username}`, "DELETE"),
  channelMessages: (id: string, before?: string) => req.get<{ messages: ChatMessageData[]; hasMore: boolean }>(`/community/channels/${id}/messages${before ? `?before=${encodeURIComponent(before)}` : ""}`),
  pinnedChannel: (id: string) => req.get<ChatMessageData[]>(`/community/channels/${id}/pinned`),
  sendChannelMessage: (id: string, body: { content?: string; replyTo?: string; kind?: string; resource?: { name: string; url: string; kind: string } }) => req.post<ChatMessageData>(`/community/channels/${id}/messages`, body),
  createChannelPoll: (id: string, body: { question: string; options: string[] }) => req.post<ChatMessageData>(`/community/channels/${id}/poll`, body),
  reactChannel: (id: string, messageId: string, emoji: string) => req.post(`/community/channels/${id}/messages/${messageId}/react`, { emoji }),
  voteChannelPoll: (id: string, messageId: string, optionIndex: number) => req.post(`/community/channels/${id}/messages/${messageId}/poll`, { optionIndex }),
  pinChannel: (id: string, messageId: string) => req.post(`/community/channels/${id}/messages/${messageId}/pin`, {}),
  deleteChannelMessage: (id: string, messageId: string) => fetchJson(`/community/channels/${id}/messages/${messageId}`, "DELETE"),

  groupMessages: (id: string, before?: string) => req.get<{ messages: ChatMessageData[]; hasMore: boolean }>(`/community/groups/${id}/messages${before ? `?before=${encodeURIComponent(before)}` : ""}`),
  pinnedGroup: (id: string) => req.get<ChatMessageData[]>(`/community/groups/${id}/pinned`),
  sendGroupMessage: (id: string, body: { content?: string; replyTo?: string; kind?: string; resource?: { name: string; url: string; kind: string } }) => req.post<ChatMessageData>(`/community/groups/${id}/messages`, body),
  createGroupPoll: (id: string, body: { question: string; options: string[] }) => req.post<ChatMessageData>(`/community/groups/${id}/poll`, body),
  reactGroup: (id: string, messageId: string, emoji: string) => req.post(`/community/groups/${id}/messages/${messageId}/react`, { emoji }),
  voteGroupPoll: (id: string, messageId: string, optionIndex: number) => req.post(`/community/groups/${id}/messages/${messageId}/poll`, { optionIndex }),
  pinGroup: (id: string, messageId: string) => req.post(`/community/groups/${id}/messages/${messageId}/pin`, {}),
  deleteGroupMessage: (id: string, messageId: string) => fetchJson(`/community/groups/${id}/messages/${messageId}`, "DELETE"),

  friends: () => req.get<PublicUser[]>("/friends"),
  friendRequests: (direction: "incoming" | "sent") => req.get<{ id: string; friend: PublicUser; createdAt: string }[]>(`/friends/requests?direction=${direction}`),
  sendFriendRequest: (identifier: string) => req.post(`/friends/${identifier}`, {}),
  acceptFriendRequest: (id: string) => req.post(`/friends/requests/${id}/accept`, {}),
  rejectFriendRequest: (id: string) => req.post(`/friends/requests/${id}/reject`, {}),
  cancelFriendRequest: (id: string) => fetchJson(`/friends/requests/${id}`, "DELETE"),
  removeFriend: (identifier: string) => fetchJson(`/friends/${identifier}`, "DELETE"),
  mutualFriends: (identifier: string) => req.get<PublicUser[]>(`/friends/${identifier}/mutual`),

  groups: (params?: Record<string, string>) => req.get<GroupData[]>("/groups" + (params ? `?${new URLSearchParams(params).toString()}` : "")),
  myGroups: () => req.get<{ group: GroupData; role: string }[]>("/groups/mine"),
  createGroup: (body: Record<string, unknown>) => req.post<GroupData>("/groups", body),
  getGroup: (id: string) => req.get<{ group: GroupData; isMember: boolean; myRole: string | null; myStatus: string | null; members: { user: PublicUser; role: string; joinedAt: string }[] }>(`/groups/${id}`),
  updateGroup: (id: string, body: Record<string, unknown>) => req.patch<GroupData>(`/groups/${id}`, body),
  archiveGroup: (id: string) => req.post(`/groups/${id}/archive`, {}),
  joinGroup: (id: string, note?: string) => req.post(`/groups/${id}/join`, { note }),
  inviteMember: (id: string, username: string) => req.post(`/groups/${id}/invite`, { username }),
  respondInvitation: (id: string, accept: boolean) => req.post(`/groups/${id}/invitation/respond`, { accept }),
  respondJoinRequest: (id: string, userId: string, accept: boolean) => req.post(`/groups/${id}/requests/${userId}/respond`, { accept }),
  setMemberRole: (id: string, userId: string, role: string) => req.patch(`/groups/${id}/members/${userId}`, { role }),
  removeMember: (id: string, userId: string) => fetchJson(`/groups/${id}/members/${userId}`, "DELETE"),
  leaveGroup: (id: string) => req.post(`/groups/${id}/leave`, {}),
  groupQuizzes: (id: string) => req.get(`/groups/${id}/quizzes`),

  discoverStudents: (params?: Record<string, string>) => req.get<any[]>("/discover/students" + (params ? `?${new URLSearchParams(params).toString()}` : "")),
  discoverGroups: (params?: Record<string, string>) => req.get<GroupData[]>("/discover/groups" + (params ? `?${new URLSearchParams(params).toString()}` : "")),
  socialProfile: (identifier: string) => req.get<any>(`/discover/students/${identifier}`),

  report: (body: { targetType: "message" | "user" | "group"; targetId: string; reason: string; details?: string }) => req.post("/moderation/reports", body),
  blockUser: (username: string) => req.post("/moderation/blocks", { username }),
  unblockUser: (username: string) => fetchJson(`/moderation/blocks/${username}`, "DELETE"),
  myBlocks: () => req.get<any[]>("/moderation/blocks"),
  moderationReports: (status?: string) => req.get<any[]>(`/moderation/reports${status ? `?status=${status}` : ""}`),
  resolveReport: (id: string, resolution: "resolved" | "dismissed", note?: string) => req.post(`/moderation/reports/${id}/resolve`, { resolution, note }),
  warnUser: (username: string, reason: string) => req.post("/moderation/warnings", { username, reason }),
  muteUser: (username: string, hours: number, reason?: string) => req.post("/moderation/mutes", { username, hours, reason }),
  restrictUser: (username: string, hours: number, reason?: string) => req.post("/moderation/restrictions", { username, hours, reason }),
  suspendUser: (username: string, reason: string) => req.post("/moderation/suspensions", { username, reason }),
  fileAppeal: (message: string) => req.post("/moderation/appeals", { message }),
  auditLog: () => req.get<any[]>("/moderation/audit-log"),

  presenceStatus: (status: "online" | "away" | "offline") => req.post("/presence/status", { status }),
  presenceBulk: (userIds: string[]) => req.get<Record<string, { status: string; lastSeenAt: string | null }>>(`/presence/bulk?userIds=${userIds.join(",")}`),
  groupPresence: (id: string) => req.get<Record<string, { status: string; lastSeenAt: string | null }>>(`/presence/groups/${id}`),
};

async function fetchJson<T>(path: string, method: string): Promise<T> {
  const res = await fetchWithSession(`${CLIENT_API_BASE}${path}`, { method, headers: { "Content-Type": "application/json" } });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) throw new Error(json.error?.message ?? `Request failed (${res.status})`);
  return json.data as T;
}

let socket: Socket | null = null;
export function getCommunitySocket(): Socket {
  if (socket) return socket;
  // WebSockets cannot pass through the Next route-handler proxy, so the socket
  // endpoint comes from the public env (baked at build time). When it is not
  // set, the socket connects to this origin — correct if the API is served on
  // the same host; otherwise set NEXT_PUBLIC_SOCKET_URL.
  const socketEnv = process.env.NEXT_PUBLIC_SOCKET_URL ?? process.env.NEXT_PUBLIC_API_URL;
  const base = socketEnv
    ? socketEnv.trim().replace(/\/api\/v1\/?$/, "")
    : typeof window !== "undefined"
      ? window.location.origin
      : "";
  socket = io(base, { withCredentials: true, transports: ["websocket", "polling"], reconnection: true });
  return socket;
}

export function disconnectCommunitySocket() {
  socket?.disconnect();
  socket = null;
}
