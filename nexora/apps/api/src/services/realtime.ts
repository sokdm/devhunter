import type { Server as SocketServer, Socket } from "socket.io";
import { Types } from "mongoose";
import { User } from "../models/User.js";
import { Channel } from "../models/Channel.js";
import { GroupMember } from "../models/Group.js";
import * as chat from "./chatService.js";
import * as presence from "./presenceService.js";
import { setPresence } from "./communityHelpers.js";
import { logger } from "../config/logger.js";
import { registerBattleHandlers } from "./battleService.js";

type SocketData = { userId: Types.ObjectId; username: string; displayName: string; avatar?: string | null; country?: string | null; totalXp: number; currentStreak?: number; privacy?: any; role?: string };

const userSockets = new Map<string, Set<string>>();

/** Set once the socket server exists so services can push live updates. */
let ioRef: SocketServer | null = null;
export function getIo() {
  return ioRef;
}

export function onlineUsers() {
  return [...userSockets.keys()];
}

export function broadcastPresence(io: SocketServer, userId: string) {
  io.emit("presence:changed", { userId, status: userSockets.has(userId) ? "online" : "offline" });
}

export function notifyUser(io: SocketServer, userId: string, payload: { type: string; title: string; body: string; link?: string }) {
  for (const socketId of userSockets.get(userId) ?? []) {
    io.to(socketId).emit("notification:new", payload);
  }
}

export function registerRealtime(io: SocketServer) {
  ioRef = io;
  io.use(async (socket, next) => {
    try {
      const headers = socket.handshake.headers as any;
      const cookieToken = String(headers?.cookie ?? "").split(";").map((c) => c.trim()).find((c) => c.startsWith("nexora_access="))?.split("=").slice(1).join("=");
      const token = (socket.handshake.auth as any)?.token ?? headers?.authorization?.replace(/^Bearer\s+/i, "") ?? cookieToken;
      if (!token) return next(new Error("Authentication required for realtime"));
      const { verifyAccessToken } = await import("../utils/tokens.js");
      const payload = verifyAccessToken(token);
      const user = await User.findById(payload.sub).lean();
      if (!user || user.status !== "active") return next(new Error("Account unavailable"));
      (socket.data as SocketData) = {
        userId: user._id, username: user.username, displayName: user.displayName, avatar: user.avatarUrl ?? null,
        country: user.country ?? null, totalXp: user.totalXp, currentStreak: user.currentStreak ?? 0,
        privacy: user.privacy, role: user.role,
      };
      return next();
    } catch {
      logger.warn("Realtime auth failed");
      return next(new Error("Authentication required for realtime"));
    }
  });

  io.on("connection", (socket: Socket) => {
    const data = socket.data as SocketData;
    const userId = String(data.userId);
    if (!userSockets.has(userId)) userSockets.set(userId, new Set());
    userSockets.get(userId)!.add(socket.id);
    socket.join(`user:${userId}`);
    void setPresence(data.userId, "online").then(() => broadcastPresence(io, userId)).catch(() => undefined);
    logger.debug(`Realtime client connected: ${data.username}`);

    socket.on("channel:join", async (channelId: string) => {
      if (!Types.ObjectId.isValid(channelId)) return socket.emit("error", { message: "Invalid channel" });
      const channel = await Channel.findById(channelId).lean();
      if (!channel || channel.status === "archived") return socket.emit("error", { message: "Channel not found" });
      socket.join(`channel:${channelId}`);
      socket.emit("channel:joined", { channelId });
    });

    socket.on("channel:leave", (channelId: string) => socket.leave(`channel:${channelId}`));

    socket.on("chat:send", async (payload: any) => {
      try {
        const { scopeType, scopeId, content, replyTo, kind, resource, poll } = payload ?? {};
        if (!["channel", "group"].includes(scopeType) || !scopeId) return socket.emit("error", { message: "Invalid message" });
        if (scopeType === "channel") {
          const channel = await Channel.findById(scopeId).lean();
          if (!channel || channel.status === "archived") return socket.emit("error", { message: "Channel not available" });
        } else {
          const membership = await GroupMember.findOne({ group: scopeId, user: data.userId, status: "joined" }).lean();
          if (!membership) return socket.emit("error", { message: "You must be an active member of this group" });
        }
        const user = await User.findById(data.userId);
        if (!user) return socket.emit("error", { message: "User not found" });
        const message = poll
          ? await chat.createPoll(user, { type: scopeType, id: scopeId }, poll)
          : await chat.sendMessage(user, { type: scopeType, id: scopeId }, { content, replyTo, kind, resource });
        io.to(`${scopeType}:${scopeId}`).emit("chat:message", message);
        socket.emit("chat:acknowledged", { id: message.id });
      } catch (err: any) {
        socket.emit("error", { message: err?.message ?? "Failed to send message" });
      }
    });

    socket.on("group:join", async (groupId: string) => {
      if (!Types.ObjectId.isValid(groupId)) return socket.emit("error", { message: "Invalid group" });
      const membership = await GroupMember.findOne({ group: groupId, user: data.userId, status: "joined" }).lean();
      if (!membership) return socket.emit("error", { message: "You must be an active member of this group" });
      socket.join(`group:${groupId}`);
      socket.emit("group:joined", { groupId, role: membership.role });
    });

    socket.on("group:leave", (groupId: string) => socket.leave(`group:${groupId}`));

    socket.on("presence:set", async (payload: any) => {
      const status = typeof payload === "string" ? payload : payload?.status;
      if (!["online", "away", "offline"].includes(status)) return;
      await presence.setMyPresence(data.userId, status).catch(() => undefined);
      broadcastPresence(io, userId);
    });

    registerBattleHandlers(io, socket);

    socket.on("disconnect", async () => {
      const set = userSockets.get(userId);
      set?.delete(socket.id);
      if (set && set.size === 0) {
        userSockets.delete(userId);
        await setPresence(data.userId, "offline").catch(() => undefined);
        broadcastPresence(io, userId);
      }
    });
  });
}
