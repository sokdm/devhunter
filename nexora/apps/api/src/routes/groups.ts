import { Router } from "express";
import { z } from "zod";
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
      limit: typeof req.query.limit === "string" ? Number(req.query.limit) : undefined,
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

router.post("/:id/invitation/respond", validateBody(z.object({ accept: z.boolean() })), async (req: Request, res, next) => {
  try { send(res, await groups.respondInvitation(await loadMe(req.user!.id), req.params.id, req.body?.accept === true)); } catch (e) { next(e); }
});

router.post("/:id/requests/:userId/respond", validateBody(z.object({ accept: z.boolean() })), async (req: Request, res, next) => {
  try { send(res, await groups.respondJoinRequest(await loadMe(req.user!.id), req.params.id, req.params.userId, req.body?.accept === true)); } catch (e) { next(e); }
});

router.patch("/:id/members/:userId", validateBody(z.object({ role: z.enum(["owner", "moderator", "member"]) })), async (req: Request, res, next) => {
  try { send(res, await groups.setMemberRole(await loadMe(req.user!.id), req.params.id, req.params.userId, String(req.body?.role ?? ""))); } catch (e) { next(e); }
});

router.delete("/:id/members/:userId", async (req: Request, res, next) => {
  try { send(res, await groups.removeMember(await loadMe(req.user!.id), req.params.id, req.params.userId)); } catch (e) { next(e); }
});

router.post("/:id/leave", async (req: Request, res, next) => {
  try { send(res, await groups.leaveGroup(await loadMe(req.user!.id), req.params.id)); } catch (e) { next(e); }
});

router.post("/:id/quizzes", validateBody(z.object({ title: z.string().trim().min(3).max(140), description: z.string().max(1000).optional(), subject: z.string().trim().min(2).max(60).optional(), questionIds: z.array(z.string().regex(/^[a-f\\d]{24}$/i)).min(1).max(100), timeLimitSeconds: z.number().int().min(0).max(14400).optional(), passMark: z.number().int().min(0).max(100).optional() })), async (req: Request, res, next) => {
  try { send(res, await groups.createGroupQuiz(await loadMe(req.user!.id), req.params.id, req.body), 201); } catch (e) { next(e); }
});

router.get("/:id/quizzes", async (req: Request, res, next) => {
  try {
    const group = await groups.getGroup(await loadMe(req.user!.id), req.params.id);
    if (group.group.visibility === "private" && !group.isMember) throw Object.assign(new Error("This is a private group"), { status: 403 });
    send(res, await groups.listGroupQuizzes(req.params.id));
  } catch (e) { next(e); }
});

export default router;
