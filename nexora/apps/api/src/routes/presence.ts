import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import type { Request } from "express";
import { validateBody } from "../middleware/validate.js";
import { send } from "../utils/response.js";
import { presenceUpdateSchema } from "@nexora/shared";
import * as presence from "../services/presenceService.js";
import { loadMe } from "../services/communityHelpers.js";

const router = Router();
router.use(requireAuth);

router.post("/status", validateBody(presenceUpdateSchema), async (req: Request, res, next) => {
  try { send(res, await presence.setMyPresence((await loadMe(req.user!.id))._id, req.body.status, req.body.showPresence)); } catch (e) { next(e); }
});

router.get("/bulk", async (req: Request, res, next) => {
  try {
    const ids = String(req.query.userIds ?? "").split(",").filter(Boolean).slice(0, 100);
    send(res, await presence.publicPresence(ids));
  } catch (e) { next(e); }
});

router.get("/groups/:id", async (req: Request, res, next) => {
  try { send(res, await presence.groupPresence(req.params.id)); } catch (e) { next(e); }
});

export default router;
