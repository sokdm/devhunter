import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import type { Request } from "express";
import { validateBody } from "../middleware/validate.js";
import { send } from "../utils/response.js";
import { groupCreateSchema, groupUpdateSchema, groupInviteSchema } from "@nexora/shared";
import * as groups from "../services/groupsService.js";
import { loadMe } from "../services/communityHelpers.js";

const router = Router();
router.use(requireAuth);

router.get("/", async (req: Request, res, next) => {
  try {
    send(res, await groups.listDiscover({
      category: typeof req.query.category === "string" ? req.query.category : undefined,
      subject: typeof req.query.subject === "string" ? req.query.subject : undefined,
      search: typeof req.query.q === "string" ? req.query.q : undefined,
      visibility: typeof req.query.visibility === "string" ? req.query.visibility : undefined,
    }));
  } catch (e) { next(e); }
});

router.get("/mine", async (req: Request, res, next) => {
  try { send(res, await groups.myGroups(await loadMe(req.user!.id))); } catch (e) { next(e); }
});

router.post("/", validateBody(groupCreateSchema), async (req: Request, res, next) => {
  try { send(res, await groups.createGroup(await loadMe(req.user!.id), req.body), 201); } catch (e) { next(e); }
});

router.get("/:id", async (req: Request, res, next) => {
  try { send(res, await groups.getGroup(await loadMe(req.user!.id), req.params.id)); } catch (e) { next(e); }
});

router.patch("/:id", validateBody(groupUpdateSchema), async (req: Request, res, next) => {
  try { send(res, await groups.updateGroup(await loadMe(req.user!.id), req.params.id, req.body)); } catch (e) { next(e); }
});

router.post("/:id/archive", async (req: Request, res, next) => {
  try { send(res, await groups.archiveGroup(await loadMe(req.user!.id), req.params.id)); } catch (e) { next(e); }
});

router.post("/:id/join", async (req: Request, res, next) => {
  try { send(res, await groups.joinGroup(await loadMe(req.user!.id), req.params.id, typeof req.body?.note === "string" ? req.body.note : undefined)); } catch (e) { next(e); }
});

router.post("/:id/invite", validateBody(groupInviteSchema), async (req: Request, res, next) => {
  try { send(res, await groups.inviteMember(await loadMe(req.user!.id), req.params.id, req.body.username)); } catch (e) { next(e); }
});

router.post("/:id/invitation/respond", async (req: Request, res, next) => {
  try { send(res, await groups.respondInvitation(await loadMe(req.user!.id), req.params.id, req.body?.accept === true)); } catch (e) { next(e); }
});

router.post("/:id/requests/:userId/respond", async (req: Request, res, next) => {
  try { send(res, await groups.respondJoinRequest(await loadMe(req.user!.id), req.params.id, req.params.userId, req.body?.accept === true)); } catch (e) { next(e); }
});

router.patch("/:id/members/:userId", async (req: Request, res, next) => {
  try { send(res, await groups.setMemberRole(await loadMe(req.user!.id), req.params.id, req.params.userId, String(req.body?.role ?? ""))); } catch (e) { next(e); }
});

router.delete("/:id/members/:userId", async (req: Request, res, next) => {
  try { send(res, await groups.removeMember(await loadMe(req.user!.id), req.params.id, req.params.userId)); } catch (e) { next(e); }
});

router.post("/:id/leave", async (req: Request, res, next) => {
  try { send(res, await groups.leaveGroup(await loadMe(req.user!.id), req.params.id)); } catch (e) { next(e); }
});

router.post("/:id/quizzes", async (req: Request, res, next) => {
  try { send(res, await groups.createGroupQuiz(await loadMe(req.user!.id), req.params.id, req.body), 201); } catch (e) { next(e); }
});

router.get("/:id/quizzes", async (req: Request, res, next) => {
  try { send(res, await groups.listGroupQuizzes(req.params.id)); } catch (e) { next(e); }
});

export default router;
