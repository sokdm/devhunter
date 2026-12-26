import { Router } from "express";
import type { Request } from "express";
import { z } from "zod";
import { Types } from "mongoose";
import { requireAuth, requirePermission } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { send } from "../utils/response.js";
import { Channel } from "../models/Channel.js";
import { ChatMessage } from "../models/ChatMessage.js";
import * as chat from "../services/chatService.js";
import { ensureNexoraAi } from "../services/nxAiUser.js";
import { audit } from "../services/moderationService.js";
import type { IUser } from "../models/User.js";

/**
 * Admin ↔ community console. Everything an administrator posts here is
 * attributed to the shared "Nexora AI" account so students see a single,
 * verified official voice instead of an individual staff member.
 */
const router = Router();
router.use(requireAuth);

router.get("/community/channels", requirePermission("admin:read"), async (_req: Request, res, next) => {
  try {
    const channels = await chat.listChannels();
    const counts = await ChatMessage.aggregate([
      { $match: { channel: { $in: channels.map((channel) => channel._id) }, deleted: false } },
      { $group: { _id: "$channel", count: { $sum: 1 }, last: { $max: "$createdAt" } } },
    ]);
    const byChannel = new Map(counts.map((row) => [String(row._id), row]));
    return send(res, {
      channels: channels.map((channel) => ({
        id: String(channel._id),
        name: channel.name,
        slug: channel.slug,
        category: channel.category,
        description: channel.description ?? "",
        messages: byChannel.get(String(channel._id))?.count ?? 0,
        lastMessageAt: byChannel.get(String(channel._id))?.last ?? null,
      })),
    });
  } catch (error) { next(error); }
});

router.get("/community/messages", requirePermission("admin:read"), async (req: Request, res, next) => {
  try {
    const channelId = String(req.query.channelId ?? "");
    if (!channelId) throw Object.assign(new Error("Pick a channel first"), { status: 400 });
    const messages = await chat.listMessages({ type: "channel", id: channelId }, { limit: 50 });
    return send(res, messages);
  } catch (error) { next(error); }
});

const broadcastSchema = z.object({
  channelId: z.string().regex(/^[a-f\d]{24}$/i),
  content: z.string().trim().min(1).max(2000),
  kind: z.enum(["text", "image", "resource"]).default("text"),
  url: z.string().url().max(500).optional(),
  name: z.string().trim().max(200).optional(),
  pin: z.boolean().default(false),
});

router.post("/community/broadcast", requirePermission("admin:write"), validateBody(broadcastSchema), async (req: Request, res, next) => {
  try {
    const body = req.body as z.infer<typeof broadcastSchema>;
    const channel = await Channel.findById(body.channelId);
    if (!channel || channel.status === "archived") throw Object.assign(new Error("Channel not found"), { status: 404 });
    const ai = await ensureNexoraAi();
    const message = await chat.sendMessage(ai as unknown as IUser, { type: "channel", id: body.channelId }, {
      content: body.content,
      kind: body.kind,
      resource: body.kind === "text" ? undefined : { name: body.name || body.content.slice(0, 60), url: body.url!, kind: "link" },
    });
    if (body.pin) await chat.togglePin(ai as unknown as IUser, { type: "channel", id: body.channelId }, message.id);
    await audit(new Types.ObjectId(req.user!.id), "community.broadcast", "channel", body.channelId, { kind: body.kind, pinned: body.pin });
    return send(res, message, 201);
  } catch (error) { next(error); }
});

export default router;
