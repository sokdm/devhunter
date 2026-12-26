import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import type { Request } from "express";
import { validateBody } from "../middleware/validate.js";
import { send } from "../utils/response.js";
import { channelCreateSchema, channelUpdateSchema, messageCreateSchema, pollCreateSchema, reactionSchema } from "@nexora/shared";
import { z } from "zod";
import * as chat from "../services/chatService.js";
import { loadMe } from "../services/communityHelpers.js";
import { communityOverview, markOnline } from "../services/communityOverview.js";
import { markRoomRead, unreadSummary } from "../services/unreadService.js";

const router = Router();
router.use(requireAuth);

/** Public community dashboard: who is online, how big we are, latest announcements. */
router.get("/overview", async (req: Request, res, next) => {
  try {
    await markOnline(req.user!.id);
    send(res, await communityOverview());
  } catch (e) { next(e); }
});

/**
 * Red badges: total unread plus a per-room breakdown. Cheap enough to poll from
 * the sidebar, and derived from `ChatRead` so it cannot drift.
 */
router.get("/unread", async (req: Request, res, next) => {
  try { send(res, await unreadSummary(req.user!.id)); } catch (e) { next(e); }
});

/** Called when a room is opened (and when the tab regains focus). */
router.post("/read", validateBody(z.object({
  scopeType: z.enum(["channel", "group"]),
  scope: z.string().regex(/^[a-f0-9]{24}$/),
})), async (req: Request, res, next) => {
  try {
    send(res, await markRoomRead(req.user!.id, req.body.scopeType, req.body.scope));
  } catch (e) { next(e); }
});

router.get("/channels", async (_req: Request, res, next) => {
  try { send(res, await chat.listChannels()); } catch (e) { next(e); }
});

router.post("/channels", validateBody(channelCreateSchema), async (req: Request, res, next) => {
  try { send(res, await chat.createChannel(await loadMe(req.user!.id), req.body), 201); } catch (e) { next(e); }
});

router.patch("/channels/:id", validateBody(channelUpdateSchema), async (req: Request, res, next) => {
  try { send(res, await chat.updateChannel(await loadMe(req.user!.id), req.params.id, req.body)); } catch (e) { next(e); }
});

router.post("/channels/:id/moderators", validateBody(z.object({ username: z.string().trim().min(3).max(64) })), async (req: Request, res, next) => {
  try { send(res, await chat.addModerator(await loadMe(req.user!.id), req.params.id, String(req.body?.username ?? ""))); } catch (e) { next(e); }
});

router.delete("/channels/:id/moderators/:username", async (req: Request, res, next) => {
  try { send(res, await chat.removeModerator(await loadMe(req.user!.id), req.params.id, req.params.username)); } catch (e) { next(e); }
});

router.get("/channels/:id/messages", async (req: Request, res, next) => {
  try {
    await chat.assertCanReadScope(await loadMe(req.user!.id), { type: "channel", id: req.params.id });
    send(res, await chat.listMessages({ type: "channel", id: req.params.id }, { before: typeof req.query.before === "string" ? req.query.before : undefined, limit: Number(req.query.limit) || 30 }));
  } catch (e) { next(e); }
});

router.get("/channels/:id/pinned", async (req: Request, res, next) => {
  try { await chat.assertCanReadScope(await loadMe(req.user!.id), { type: "channel", id: req.params.id }); send(res, await chat.pinnedMessages({ type: "channel", id: req.params.id })); } catch (e) { next(e); }
});

router.post("/channels/:id/messages", validateBody(messageCreateSchema), async (req: Request, res, next) => {
  try { send(res, await chat.sendMessage(await loadMe(req.user!.id), { type: "channel", id: req.params.id }, req.body), 201); } catch (e) { next(e); }
});

router.post("/channels/:id/poll", validateBody(pollCreateSchema), async (req: Request, res, next) => {
  try { send(res, await chat.createPoll(await loadMe(req.user!.id), { type: "channel", id: req.params.id }, req.body), 201); } catch (e) { next(e); }
});

router.post("/channels/:id/messages/:messageId/react", validateBody(reactionSchema), async (req: Request, res, next) => {
  try { send(res, await chat.reactToMessage(await loadMe(req.user!.id), { type: "channel", id: req.params.id }, req.params.messageId, req.body.emoji)); } catch (e) { next(e); }
});

router.post("/channels/:id/messages/:messageId/poll", validateBody(z.object({ optionIndex: z.number().int().min(0).max(5) })), async (req: Request, res, next) => {
  try { send(res, await chat.votePoll(await loadMe(req.user!.id), { type: "channel", id: req.params.id }, req.params.messageId, Number(req.body?.optionIndex ?? -1))); } catch (e) { next(e); }
});

router.post("/channels/:id/messages/:messageId/pin", validateBody(z.object({}).optional()), async (req: Request, res, next) => {
  try { send(res, await chat.togglePin(await loadMe(req.user!.id), { type: "channel", id: req.params.id }, req.params.messageId)); } catch (e) { next(e); }
});

router.delete("/channels/:id/messages/:messageId", async (req: Request, res, next) => {
  try { send(res, await chat.deleteMessage(await loadMe(req.user!.id), { type: "channel", id: req.params.id }, req.params.messageId)); } catch (e) { next(e); }
});

// Group chat (HTTP history endpoints; realtime over Socket.IO)
router.get("/groups/:id/messages", async (req: Request, res, next) => {
  try {
    const { getGroup } = await import("../services/groupsService.js");
    await getGroup(await loadMe(req.user!.id), req.params.id);
    send(res, await chat.listMessages({ type: "group", id: req.params.id }, { before: typeof req.query.before === "string" ? req.query.before : undefined, limit: Number(req.query.limit) || 30 }));
  } catch (e) { next(e); }
});

router.get("/groups/:id/pinned", async (req: Request, res, next) => {
  try {
    await chat.assertCanReadScope(await loadMe(req.user!.id), { type: "group", id: req.params.id });
    send(res, await chat.pinnedMessages({ type: "group", id: req.params.id }));
  } catch (e) { next(e); }
});

router.post("/groups/:id/messages", validateBody(messageCreateSchema), async (req: Request, res, next) => {
  try { send(res, await chat.sendMessage(await loadMe(req.user!.id), { type: "group", id: req.params.id }, req.body), 201); } catch (e) { next(e); }
});

router.post("/groups/:id/poll", validateBody(pollCreateSchema), async (req: Request, res, next) => {
  try { send(res, await chat.createPoll(await loadMe(req.user!.id), { type: "group", id: req.params.id }, req.body), 201); } catch (e) { next(e); }
});

router.post("/groups/:id/messages/:messageId/react", validateBody(reactionSchema), async (req: Request, res, next) => {
  try { send(res, await chat.reactToMessage(await loadMe(req.user!.id), { type: "group", id: req.params.id }, req.params.messageId, req.body.emoji)); } catch (e) { next(e); }
});

router.post("/groups/:id/messages/:messageId/poll", validateBody(z.object({ optionIndex: z.number().int().min(0).max(5) })), async (req: Request, res, next) => {
  try { send(res, await chat.votePoll(await loadMe(req.user!.id), { type: "group", id: req.params.id }, req.params.messageId, Number(req.body?.optionIndex ?? -1))); } catch (e) { next(e); }
});

router.post("/groups/:id/messages/:messageId/pin", validateBody(z.object({}).optional()), async (req: Request, res, next) => {
  try { send(res, await chat.togglePin(await loadMe(req.user!.id), { type: "group", id: req.params.id }, req.params.messageId)); } catch (e) { next(e); }
});

router.delete("/groups/:id/messages/:messageId", async (req: Request, res, next) => {
  try { send(res, await chat.deleteMessage(await loadMe(req.user!.id), { type: "group", id: req.params.id }, req.params.messageId)); } catch (e) { next(e); }
});

export default router;
