import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import type { Request } from "express";
import { send } from "../utils/response.js";
import * as discovery from "../services/discoveryService.js";
import { listChannels } from "../services/chatService.js";
import { loadMe } from "../services/communityHelpers.js";

const router = Router();
router.use(requireAuth);

router.get("/students", async (req: Request, res, next) => {
  try {
    send(res, await discovery.discoverStudents(await loadMe(req.user!.id), {
      query: typeof req.query.q === "string" ? req.query.q : undefined,
      subject: typeof req.query.subject === "string" ? req.query.subject : undefined,
      interest: typeof req.query.interest === "string" ? req.query.interest : undefined,
      country: typeof req.query.country === "string" ? req.query.country : undefined,
      level: typeof req.query.level === "string" ? req.query.level : undefined,
      limit: typeof req.query.limit === "string" ? Number(req.query.limit) : undefined,
    }));
  } catch (e) { next(e); }
});

router.get("/groups", async (req: Request, res, next) => {
  try {
    send(res, await discovery.discoverGroups({
      category: typeof req.query.category === "string" ? req.query.category : undefined,
      subject: typeof req.query.subject === "string" ? req.query.subject : undefined,
      search: typeof req.query.q === "string" ? req.query.q : undefined,
      limit: typeof req.query.limit === "string" ? Number(req.query.limit) : undefined,
    }));
  } catch (e) { next(e); }
});

router.get("/channels", async (_req: Request, res, next) => {
  try { send(res, await listChannels()); } catch (e) { next(e); }
});

router.get("/students/:identifier", async (req: Request, res, next) => {
  try { send(res, await discovery.getSocialProfile(await loadMe(req.user!.id), req.params.identifier)); } catch (e) { next(e); }
});

export default router;
