import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import type { Request } from "express";
import { send } from "../utils/response.js";
import * as friends from "../services/friendsService.js";
import { loadMe } from "../services/communityHelpers.js";

const router = Router();
router.use(requireAuth);

router.get("/", async (req: Request, res, next) => {
  try { send(res, await friends.listFriends(await loadMe(req.user!.id))); } catch (e) { next(e); }
});

router.get("/requests", async (req: Request, res, next) => {
  try { send(res, await friends.listRequests(await loadMe(req.user!.id), req.query.direction !== "sent")); } catch (e) { next(e); }
});

router.post("/:identifier", async (req: Request, res, next) => {
  try { send(res, await friends.sendFriendRequest(await loadMe(req.user!.id), req.params.identifier), 201); } catch (e) { next(e); }
});

router.post("/requests/:id/accept", async (req: Request, res, next) => {
  try { send(res, await friends.respondFriendRequest(await loadMe(req.user!.id), req.params.id, true)); } catch (e) { next(e); }
});

router.post("/requests/:id/reject", async (req: Request, res, next) => {
  try { send(res, await friends.respondFriendRequest(await loadMe(req.user!.id), req.params.id, false)); } catch (e) { next(e); }
});

router.delete("/requests/:id", async (req: Request, res, next) => {
  try { send(res, await friends.cancelFriendRequest(await loadMe(req.user!.id), req.params.id)); } catch (e) { next(e); }
});

router.delete("/:identifier", async (req: Request, res, next) => {
  try { send(res, await friends.removeFriend(await loadMe(req.user!.id), req.params.identifier)); } catch (e) { next(e); }
});

router.get("/:identifier/mutual", async (req: Request, res, next) => {
  try { send(res, await friends.mutualFriends(await loadMe(req.user!.id), req.params.identifier)); } catch (e) { next(e); }
});

export default router;
