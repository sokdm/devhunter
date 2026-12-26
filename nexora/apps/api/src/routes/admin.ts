import { Router } from "express";
import { z } from "zod";
import { Types } from "mongoose";
import { paginationSchema } from "@nexora/shared";
import { requireAuth, requirePermission } from "../middleware/auth.js";
import { validateBody, validateQuery } from "../middleware/validate.js";
import { audit } from "../services/moderationService.js";
import { send, sendPaginated } from "../utils/response.js";
import { User } from "../models/User.js";
import { Competition } from "../models/Competition.js";
import { Course } from "../models/Course.js";

export const adminRouter = Router();
adminRouter.use(requireAuth, requirePermission("admin:read"));

/**
 * Grants or removes the blue "verified student" badge. Only staff with write
 * access can do this, and every change is audited.
 */
adminRouter.patch("/users/:id/verify", requirePermission("admin:write"), validateBody(z.object({ verified: z.boolean() })), async (req, res, next) => {
  try {
    if (!Types.ObjectId.isValid(req.params.id)) throw Object.assign(new Error("Invalid user"), { status: 400 });
    const user = await User.findByIdAndUpdate(req.params.id, { $set: { verified: req.body.verified } }, { new: true });
    if (!user) throw Object.assign(new Error("User not found"), { status: 404 });
    await audit(new Types.ObjectId(req.user!.id), req.body.verified ? "user.verify" : "user.unverify", "user", req.params.id);
    return send(res, { ok: true, verified: user.verified });
  } catch (error) { next(error); }
});

adminRouter.get("/stats", async (_req, res, next) => {
  try {
    const [users, verified, courses, competitions, active7d] = await Promise.all([
      User.countDocuments(), User.countDocuments({ emailVerified: true }),
      Course.countDocuments({ isPublished: true }), Competition.countDocuments({ status: "upcoming" }),
      User.countDocuments({ lastActiveAt: { $gte: new Date(Date.now() - 7 * 86400000) } }),
    ]);
    return send(res, { users, verified, publishedCourses: courses, upcomingCompetitions: competitions, activeLast7Days: active7d });
  } catch (e) { next(e); }
});

adminRouter.get("/users", validateQuery(paginationSchema), async (req, res, next) => {
  try {
    const { page, limit } = req.query as unknown as { page: number; limit: number };
    const [users, total] = await Promise.all([
      User.find().select("username displayName email role status plan emailVerified verified totalXp currentStreak createdAt lastLoginAt").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      User.countDocuments(),
    ]);
    return sendPaginated(res, users.map((u) => ({ ...u, id: String(u._id) })), { page, limit, total });
  } catch (e) { next(e); }
});
