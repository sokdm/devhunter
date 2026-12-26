import { Router } from "express";
import { paginationSchema } from "@nexora/shared";
import { requireAuth, requirePermission } from "../middleware/auth.js";
import { validateQuery } from "../middleware/validate.js";
import { send, sendPaginated } from "../utils/response.js";
import { User } from "../models/User.js";
import { Competition } from "../models/Competition.js";
import { Course } from "../models/Course.js";

export const adminRouter = Router();
adminRouter.use(requireAuth, requirePermission("admin:read"));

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
      User.find().select("username displayName email role status plan emailVerified totalXp currentStreak createdAt lastLoginAt").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      User.countDocuments(),
    ]);
    return sendPaginated(res, users.map((u) => ({ ...u, id: String(u._id) })), { page, limit, total });
  } catch (e) { next(e); }
});
