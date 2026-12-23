import { Router } from "express";
import { tutorMessageSchema } from "@nexora/shared";
import { validateBody } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { send } from "../utils/response.js";
import { TutorConversation, TutorMessage } from "../models/Tutor.js";
import * as tutor from "../services/aiTutorService.js";
import { badRequest } from "../utils/response.js";

export const tutorRouter = Router();
tutorRouter.use(requireAuth);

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
    return send(res, { conversationId: result.conversationId, message: { ...result.message.toObject(), id: String(result.message._id) } });
  } catch (e) { next(e); }
});

// Streaming SSE. All AI calls go through the backend; the key never reaches the browser.
tutorRouter.post("/messages/stream", validateBody(tutorMessageSchema), async (req, res, next) => {
  try {
    tutor.assertAiConfigured();
    await tutor.checkUsageLimit(req.user!.id);
    const conv = await tutor.ensureConversation(req.user!.id, req.body.conversationId, req.body.mode, req.body.level, req.body.subject, req.body.channel ?? "text");
    await TutorMessage.create({ conversation: conv._id, user: req.user!.id, role: "user", content: req.body.message, mode: req.body.mode, level: req.body.level });
    const history = await tutor.buildContext(String(conv._id));
    const system = `${tutor.TUTOR_SYSTEM_PROMPTS[req.body.mode] ?? tutor.TUTOR_SYSTEM_PROMPTS.general} ${tutor.LEVEL_INSTRUCTIONS[req.body.level] ?? ""}${req.body.subject ? ` Focus on ${req.body.subject}.` : ""}`;
    const model = tutor.resolveTutorModel(req.body.model);
    tutor.assertTutorModelAllowed(model);
    const upstream = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, "Content-Type": "application/json", "X-Title": "Nexora AI Tutor" },
      body: JSON.stringify({ model, messages: [{ role: "system", content: system }, ...history], stream: true, temperature: 0.7, max_tokens: 1200 }),
    });
    if (!upstream.ok || !upstream.body) throw new Error("AI gateway error");
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
    let full = "";
    const reader = upstream.body.getReader();
    const decoder = new TextDecoder();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      for (const line of decoder.decode(value, { stream: true }).split("\n")) {
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (payload === "[DONE]") continue;
        try {
          const chunk = JSON.parse(payload) as { choices?: { delta?: { content?: string } }[] };
          const text = chunk.choices?.[0]?.delta?.content ?? "";
          if (text) { full += text; res.write(`data: ${JSON.stringify({ text })}\n\n`); }
        } catch { /* partial chunk */ }
      }
    }
    const saved = await TutorMessage.create({ conversation: conv._id, user: req.user!.id, role: "assistant", content: full, mode: req.body.mode, level: req.body.level, model });
    res.write(`data: ${JSON.stringify({ done: true, conversationId: String(conv._id), messageId: String(saved._id) })}\n\n`);
    res.end();
  } catch (e) { next(e); }
});
