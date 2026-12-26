import express, { Router } from "express";
import { z } from "zod";
import { TUTOR_LEVELS, TUTOR_MODES, publicPlanCatalogue } from "@nexora/shared";
import { requireAuth } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { badRequest, send } from "../utils/response.js";
import * as aile from "../services/aileService.js";
import { getEntitlementState, getReasoningUsage } from "../services/entitlementService.js";
import { listModels } from "../services/aiTutorService.js";

const lessonBodySchema = z.object({
  conversationId: z.string().trim().max(64).optional(),
  message: z.string().trim().min(1).max(4000),
  mode: z.enum(TUTOR_MODES).default("general"),
  level: z.enum(TUTOR_LEVELS).default("standard"),
  subject: z.string().trim().max(60).optional(),
  depth: z.enum(["quick", "standard", "deep"]).default("standard"),
  practiceMode: z.boolean().optional(),
  model: z.string().trim().max(120).optional(),
  attachmentIds: z.array(z.string().trim().max(64)).max(3).optional(),
});

const quizBodySchema = z.object({
  quizTitle: z.string().trim().max(140).optional(),
  answers: z.record(z.unknown()).refine((value) => Object.keys(value).length <= 24, "Too many answers"),
});

const progressBodySchema = z.object({
  blockIndex: z.number().int().min(0).max(200).optional(),
  completed: z.boolean().optional(),
  bookmarked: z.boolean().optional(),
});

const uploadHandler = (req: express.Request, _res: express.Response, next: express.NextFunction) => {
  // Hard ceiling is the largest plan allowance; the service narrows it per plan.
  return express.raw({ type: () => true, limit: "16mb" })(req, _res, (error) => {
    if (error && typeof error === "object" && "type" in error && error.type === "entity.too.large") {
      return next(Object.assign(new Error("Attachment exceeds the 15 MB limit"), { status: 413 }));
    }
    return error ? next(error) : next();
  });
};

export const aileRouter = Router();

aileRouter.get("/plans", (_req, res) => send(res, { plans: publicPlanCatalogue() }));

/* Everything below requires a session — subscription limits never rely on UI. */
aileRouter.use(requireAuth);

aileRouter.get("/entitlements", async (req, res, next) => {
  try {
    const state = await getEntitlementState(req.user!.id, req.user!.plan);
    // Model policy and the reasoning allowance travel with the entitlements so
    // the browser can render the picker (paid plans only) and the quota hint.
    const [models, reasoning] = await Promise.all([
      listModels(state.plan),
      getReasoningUsage(req.user!.id, state.plan),
    ]);
    return send(res, { ...state, catalogue: publicPlanCatalogue(), models, reasoning });
  } catch (e) { next(e); }
});

aileRouter.post("/lessons", validateBody(lessonBodySchema), async (req, res, next) => {
  try {
    const result = await aile.generateLesson({ userId: req.user!.id, ...req.body });
    return send(res, result, 201);
  } catch (e) { next(e); }
});

/**
 * Server-sent events for lesson generation. Only coarse progress events and the
 * final validated payload are streamed — never raw model JSON — so a partial
 * document can never reach the renderer.
 */
aileRouter.post("/lessons/stream", validateBody(lessonBodySchema), async (req, res, next) => {
  let headersSent = false;
  try {
    // Reject entitlement/model/allowance problems with a normal JSON error
    // before the SSE stream starts.
    await aile.assertLessonRequestAllowed({ userId: req.user!.id, practiceMode: req.body.practiceMode, model: req.body.model });
    const controller = new AbortController();
    let clientDisconnected = false;
    res.on("close", () => {
      if (!res.writableEnded) {
        clientDisconnected = true;
        controller.abort();
      }
    });
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    headersSent = true;
    const emit = (payload: unknown) => {
      if (!clientDisconnected && !res.writableEnded) res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };
    emit({ type: "stage", stage: "planning", message: "Choosing the best way to explain this…" });
    const timer = setTimeout(() => emit({ type: "stage", stage: "drafting", message: "Writing the explanation and examples…" }), 900);
    try {
      const result = await aile.generateLesson({ userId: req.user!.id, ...req.body }, controller.signal);
      clearTimeout(timer);
      emit({ type: "stage", stage: "validating", message: "Checking the lesson structure…" });
      emit({ type: "lesson", ...result });
      emit({ type: "done" });
    } finally {
      clearTimeout(timer);
    }
    if (!clientDisconnected) res.end();
  } catch (e) {
    if (headersSent && !res.writableEnded) {
      const message = e instanceof Error ? e.message : "The learning engine could not build that lesson.";
      if (!res.destroyed) {
        res.write(`data: ${JSON.stringify({ type: "error", message })}\n\n`);
        res.end();
      }
      return;
    }
    if (!res.destroyed) next(e);
  }
});

aileRouter.get("/history", async (req, res, next) => {
  try {
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    return send(res, await aile.listLessonHistory(req.user!.id, {
      limit,
      bookmarkedOnly: req.query.bookmarked === "true",
      subject: typeof req.query.subject === "string" ? req.query.subject.slice(0, 60) : undefined,
    }));
  } catch (e) { next(e); }
});

aileRouter.get("/lessons/:id", async (req, res, next) => {
  try {
    return send(res, await aile.getLessonForStudent(req.user!.id, req.params.id));
  } catch (e) { next(e); }
});

aileRouter.post("/lessons/:id/quiz", validateBody(quizBodySchema), async (req, res, next) => {
  try {
    return send(res, await aile.submitLessonQuiz(req.user!.id, req.params.id, req.body));
  } catch (e) { next(e); }
});

aileRouter.post("/lessons/:id/progress", validateBody(progressBodySchema), async (req, res, next) => {
  try {
    return send(res, await aile.updateLessonProgress(req.user!.id, req.params.id, req.body));
  } catch (e) { next(e); }
});

aileRouter.delete("/lessons/:id", async (req, res, next) => {
  try {
    return send(res, await aile.deleteLesson(req.user!.id, req.params.id));
  } catch (e) { next(e); }
});

aileRouter.post("/uploads", uploadHandler, async (req, res, next) => {
  try {
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) return next(badRequest("Attach a file to upload."));
    const rawName = String(req.headers["x-file-name"] ?? "attachment").slice(0, 400);
    let name = rawName;
    try { name = decodeURIComponent(rawName); } catch { /* keep the raw header */ }
    name = name.replace(/[\u0000-\u001f]/g, "").slice(0, 200) || "attachment";
    const requestedType = String(req.headers["x-file-type"] ?? "").split(";")[0].trim().toLowerCase();
    const fallbackType = String(req.headers["content-type"] ?? "").split(";")[0].trim().toLowerCase();
    const mime = requestedType && requestedType !== "application/octet-stream" ? requestedType : fallbackType;
    const conversationId = typeof req.headers["x-conversation-id"] === "string" ? req.headers["x-conversation-id"] : undefined;
    return send(res, await aile.saveAttachment(req.user!.id, { name, mime, buffer: req.body, conversationId }), 201);
  } catch (e) { next(e); }
});
