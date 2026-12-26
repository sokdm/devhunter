import express, { Router } from "express";
import { z } from "zod";
import { tutorMessageSchema } from "@nexora/shared";
import { validateBody } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { send } from "../utils/response.js";
import { TutorConversation, TutorMessage } from "../models/Tutor.js";
import { tutorChatReward } from "../services/xpService.js";

export const tutorRouter = Router();
tutorRouter.use(requireAuth);

tutorRouter.post("/transcribe", (req, res, next) => {
  const mediaType = String(req.headers["content-type"] ?? "").split(";")[0].toLowerCase();
  if (!allowedAudioTypes.has(mediaType)) return next(badRequest("Use WebM, Ogg, MP4, or WAV audio"));
  return express.raw({ type: () => true, limit: "8mb" })(req, res, (error) => error ? handleAudioUploadError(error, req, res, next) : next());
}, async (req, res, next) => {
  const controller = new AbortController();
  res.on("close", () => controller.abort());
  try {
    if (!Buffer.isBuffer(req.body)) return next(badRequest("Audio data is required"));
    const contentType = String(req.headers["content-type"] ?? "audio/webm").split(";")[0].toLowerCase();
    const text = await tutor.transcribeTutorAudio(req.body, contentType, controller.signal);
    return send(res, { text });
  } catch (e) { if (!res.destroyed) next(e); }
});
tutorRouter.post("/speech", validateBody(z.object({ text: z.string().trim().min(1).max(900) })), async (req, res, next) => {
  const controller = new AbortController();
  res.on("close", () => controller.abort());
  try {
    const audio = await tutor.synthesizeTutorSpeech(req.body.text, controller.signal);
    if (!audio.body || res.destroyed) return;
    res.status(200).setHeader("Content-Type", audio.headers.get("content-type") ?? "audio/mpeg");
    res.setHeader("Cache-Control", "no-store");
    const bytes = Buffer.from(await audio.arrayBuffer());
    if (!res.destroyed) res.end(bytes);
  } catch (e) { if (!res.destroyed) next(e); }
});

tutorRouter.get("/models", async (_req, res, next) => {
  try { return send(res, await tutor.listModels()); } catch (e) { next(e); }
});
tutorRouter.get("/usage", async (req, res, next) => {
  try { return send(res, await tutor.getUsage(req.user!.id)); } catch (e) { next(e); }
});
tutorRouter.get("/conversations", async (req, res, next) => {
  try {
    const items = await TutorConversation.find({ user: req.user!.id }).sort({ updatedAt: -1 }).limit(30).lean();
    return send(res, items.map((c) => ({ ...c, id: String(c._id) })));
  } catch (e) { next(e); }
});
tutorRouter.get("/conversations/:id/messages", async (req, res, next) => {
  try {
    const conv = await TutorConversation.findOne({ _id: req.params.id, user: req.user!.id }).lean();
    if (!conv) return next(badRequest("Conversation not found"));
    const before = typeof req.query.before === "string" ? new Date(req.query.before) : undefined;
    if (before && Number.isNaN(before.getTime())) return next(badRequest("Invalid message cursor"));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));
    const query = { conversation: conv._id, ...(before ? { createdAt: { $lt: before } } : {}) };
    const messages = await TutorMessage.find(query).sort({ createdAt: -1, _id: -1 }).limit(limit + 1).lean();
    const hasMore = messages.length > limit;
    const page = messages.slice(0, limit).reverse();
    return send(res, { conversation: { ...conv, id: String(conv._id) }, messages: page.map((m) => ({ ...m, id: String(m._id) })), hasMore, nextBefore: hasMore ? page[0]?.createdAt : undefined });
  } catch (e) { next(e); }
});

tutorRouter.post("/messages", validateBody(tutorMessageSchema), async (req, res, next) => {
  try {
    const result = await tutor.sendTutorMessage({ userId: req.user!.id, ...req.body });
    const xpAwarded = await tutorChatReward(req.user!.id, `ask:${String(result.message._id)}`).catch(() => 0);
    return send(res, { conversationId: result.conversationId, message: { ...result.message.toObject(), id: String(result.message._id) }, xpAwarded });
  } catch (e) { next(e); }
});

// Streaming SSE. All AI calls go through the backend; the key never reaches the browser.
tutorRouter.post("/messages/stream", validateBody(tutorMessageSchema), async (req, res, next) => {
  try {
    tutor.assertAiConfigured();
    await tutor.checkUsageLimit(req.user!.id);
    const conv = await tutor.ensureConversation(req.user!.id, req.body.conversationId, req.body.mode, req.body.level, req.body.subject, req.body.channel ?? "text");
    if (!req.body.conversationId) conv.title = req.body.message.slice(0, 60);
    await conv.save();
    const userMessage = await TutorMessage.create({ conversation: conv._id, user: req.user!.id, role: "user", content: req.body.message, mode: req.body.mode, level: req.body.level });
    // Studying with the tutor earns a little XP (daily-capped by the XP rule).
    const xpAwarded = await tutorChatReward(req.user!.id, `ask:${String(userMessage._id)}`).catch(() => 0);
    const history = await tutor.buildContext(String(conv._id));
    const system = `Your name is Tessa. Speak conversationally and naturally. ${tutor.TUTOR_SYSTEM_PROMPTS[req.body.mode] ?? tutor.TUTOR_SYSTEM_PROMPTS.general} ${tutor.LEVEL_INSTRUCTIONS[req.body.level] ?? ""}${req.body.subject ? ` Focus on ${req.body.subject}.` : ""}`;
    const model = tutor.resolveTutorModel(req.body.model);
    tutor.assertTutorModelAllowed(req.user!.plan, model, req.body.model);
    const controller = new AbortController();
    let clientDisconnected = false;
    res.on("close", () => { if (!res.writableEnded) { clientDisconnected = true; controller.abort(); } });
    const upstream = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, "Content-Type": "application/json", "X-Title": "Nexora AI Tutor" },
      body: JSON.stringify({ model, messages: [{ role: "system", content: system }, ...history], stream: true, temperature: 0.7, max_tokens: 1200 }),
      signal: controller.signal,
    });
    if (!upstream.ok || !upstream.body) throw Object.assign(new Error(`OpenRouter returned ${upstream.status}`), { status: 503 });
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
    let full = "";
    let sseBuffer = "";
    const reader = upstream.body.getReader();
    const decoder = new TextDecoder();
    for (;;) {
      const { done, value } = await reader.read();
      if (done || clientDisconnected) break;
      sseBuffer += decoder.decode(value, { stream: true });
      const events = sseBuffer.split("\n\n");
      sseBuffer = events.pop() ?? "";
      for (const event of events) {
        const line = event.split("\n").find((part) => part.startsWith("data:"));
        if (!line) continue;
        const payload = line.slice(5).trim();
        if (payload === "[DONE]") continue;
        try {
          const chunk = JSON.parse(payload) as { choices?: { delta?: { content?: string } }[] };
          const text = chunk.choices?.[0]?.delta?.content ?? "";
          if (text) { full += text; if (!clientDisconnected) res.write(`data: ${JSON.stringify({ text })}\n\n`); }
        } catch { /* ignore provider metadata events */ }
      }
    }
    if (clientDisconnected || !full) return;
    const saved = await TutorMessage.create({ conversation: conv._id, user: req.user!.id, role: "assistant", content: full, mode: req.body.mode, level: req.body.level, model });
    res.write(`data: ${JSON.stringify({ done: true, conversationId: String(conv._id), messageId: String(saved._id), xpAwarded })}\n\n`);
    res.end();
  } catch (e) { if (!res.destroyed) next(e); }
});

tutorRouter.patch("/conversations/:id", async (req, res, next) => {
  try {
    const title = String((req.body as { title?: unknown })?.title ?? "").trim().slice(0, 120);
    if (!title) return next(badRequest("A conversation title is required."));
    const conv = await TutorConversation.findOneAndUpdate({ _id: req.params.id, user: req.user!.id }, { $set: { title } }, { new: true }).lean();
    if (!conv) return next(badRequest("Conversation not found"));
    return send(res, { id: String(conv._id), title: conv.title });
  } catch (e) { next(e); }
});

tutorRouter.delete("/conversations/:id", async (req, res, next) => {
  try {
    const conv = await TutorConversation.findOneAndDelete({ _id: req.params.id, user: req.user!.id }).lean();
    if (!conv) return next(badRequest("Conversation not found"));
    await TutorMessage.deleteMany({ conversation: conv._id, user: req.user!.id });
    return send(res, { deleted: true });
  } catch (e) { next(e); }
});
import * as tutor from "../services/aiTutorService.js";
import { badRequest } from "../utils/response.js";

const allowedAudioTypes = new Set(["audio/webm", "audio/ogg", "audio/mp4", "audio/wav"]);
function handleAudioUploadError(error: unknown, _req: express.Request, _res: express.Response, next: express.NextFunction) {
  if (error && typeof error === "object" && "type" in error && error.type === "entity.too.large") {
    return next(Object.assign(new Error("Audio upload exceeds the 8 MB limit"), { status: 413 }));
  }
  return next(error);
}
