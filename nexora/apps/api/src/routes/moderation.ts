import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import type { Request } from "express";
import { validateBody } from "../middleware/validate.js";
import { send } from "../utils/response.js";
import { reportSchema, blockSchema, muteSchema, warnSchema, restrictSchema, suspendSchema, appealSchema } from "@nexora/shared";
import * as mod from "../services/moderationService.js";
import * as chat from "../services/chatService.js";
import { loadMe } from "../services/communityHelpers.js";

const router = Router();
router.use(requireAuth);

router.post("/reports", validateBody(reportSchema), async (req: Request, res, next) => {
  try { send(res, await mod.reportContent(await loadMe(req.user!.id), req.body), 201); } catch (e) { next(e); }
});

router.get("/reports", async (req: Request, res, next) => {
  try { send(res, await mod.listReports(await loadMe(req.user!.id), { status: typeof req.query.status === "string" ? req.query.status : undefined })); } catch (e) { next(e); }
});

router.post("/reports/:id/resolve", validateBody(z.object({ resolution: z.enum(["resolved", "dismissed"]), note: z.string().max(1000).optional() })), async (req: Request, res, next) => {
  try { send(res, await mod.resolveReport(await loadMe(req.user!.id), req.params.id, req.body?.resolution, req.body?.note)); } catch (e) { next(e); }
});

router.post("/blocks", validateBody(blockSchema), async (req: Request, res, next) => {
  try { send(res, await mod.blockUser(await loadMe(req.user!.id), req.body.username)); } catch (e) { next(e); }
});

router.get("/blocks", async (req: Request, res, next) => {
  try { send(res, await mod.listBlocks(await loadMe(req.user!.id))); } catch (e) { next(e); }
});

router.delete("/blocks/:username", async (req: Request, res, next) => {
  try { send(res, await mod.unblockUser(await loadMe(req.user!.id), req.params.username)); } catch (e) { next(e); }
});

router.post("/mutes", validateBody(muteSchema), async (req: Request, res, next) => {
  try { send(res, await chat.muteUser(await loadMe(req.user!.id), req.body.username, req.body.hours, req.body.channelId, req.body.reason)); } catch (e) { next(e); }
});

router.post("/warnings", validateBody(warnSchema), async (req: Request, res, next) => {
  try { send(res, await mod.warnUser(await loadMe(req.user!.id), req.body.username, req.body.reason), 201); } catch (e) { next(e); }
});

router.post("/restrictions", validateBody(restrictSchema), async (req: Request, res, next) => {
  try { send(res, await mod.restrictUser(await loadMe(req.user!.id), req.body.username, req.body.hours, req.body.reason)); } catch (e) { next(e); }
});

router.post("/suspensions", validateBody(suspendSchema), async (req: Request, res, next) => {
  try { send(res, await mod.suspendUser(await loadMe(req.user!.id), req.body.username, req.body.reason)); } catch (e) { next(e); }
});

router.post("/appeals", validateBody(appealSchema), async (req: Request, res, next) => {
  try { send(res, await mod.fileAppeal(await loadMe(req.user!.id), req.body), 201); } catch (e) { next(e); }
});

router.get("/appeals", async (req: Request, res, next) => {
  try { send(res, await mod.listAppeals(await loadMe(req.user!.id))); } catch (e) { next(e); }
});

router.post("/appeals/:id/resolve", validateBody(z.object({ decision: z.enum(["accepted", "rejected"]), note: z.string().max(1000).optional() })), async (req: Request, res, next) => {
  try { send(res, await mod.resolveAppeal(await loadMe(req.user!.id), req.params.id, req.body?.decision, req.body?.note)); } catch (e) { next(e); }
});

router.get("/audit-log", async (req: Request, res, next) => {
  try { send(res, await mod.auditLog(await loadMe(req.user!.id))); } catch (e) { next(e); }
});

export default router;
