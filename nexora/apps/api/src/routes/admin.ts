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
 * Grants or removes the green "verified student" badge. Verified students are
 * ranked above everyone else in search and discovery, so this is a real
 * visibility change, not just decoration. Every change is audited.
 */
adminRouter.patch("/users/:id/verify", requirePermission("admin:write"), validateBody(z.object({ verified: z.boolean() })), async (req, res, next) => {
  try {
    if (!Types.ObjectId.isValid(req.params.id)) throw Object.assign(new Error("Invalid user"), { status: 400 });
    const user = await User.findByIdAndUpdate(
      req.params.id,
      req.body.verified
        ? { $set: { verified: true, verifiedAt: new Date(), verifiedBy: new Types.ObjectId(req.user!.id) } }
        : { $set: { verified: false }, $unset: { verifiedAt: 1, verifiedBy: 1 } },
      { new: true },
    );
    if (!user) throw Object.assign(new Error("User not found"), { status: 404 });
    await audit(new Types.ObjectId(req.user!.id), req.body.verified ? "user.verify" : "user.unverify", "user", req.params.id);
    return send(res, { ok: true, verified: user.verified, verifiedAt: user.verifiedAt ?? null });
  } catch (error) { next(error); }
});

/**
 * Ban / unban. A ban suspends the account, records why, and revokes every
 * refresh token so an existing session cannot keep working. Unbanning restores
 * access without touching XP, streak or the account's data.
 */
adminRouter.patch("/users/:id/ban", requirePermission("user:ban"), validateBody(z.object({
  banned: z.boolean(),
  reason: z.string().trim().max(300).optional(),
})), async (req, res, next) => {
  try {
    if (!Types.ObjectId.isValid(req.params.id)) throw Object.assign(new Error("Invalid user"), { status: 400 });
    if (String(req.params.id) === req.user!.id) throw Object.assign(new Error("You cannot ban your own account"), { status: 400 });
    const user = await User.findById(req.params.id);
    if (!user) throw Object.assign(new Error("User not found"), { status: 404 });
    if (req.body.banned) {
      if (user.role === "admin" || user.role === "super_admin") {
        throw Object.assign(new Error("Administrators cannot be banned from here"), { status: 403 });
      }
      user.status = "suspended";
      user.bannedAt = new Date();
      user.bannedBy = new Types.ObjectId(req.user!.id);
      user.banReason = req.body.reason || "Banned by an administrator";
      user.refreshTokens = [];
    } else {
      user.status = "active";
      user.bannedAt = undefined;
      user.bannedBy = undefined;
      user.banReason = undefined;
    }
    await user.save();
    await audit(new Types.ObjectId(req.user!.id), req.body.banned ? "user.ban" : "user.unban", "user", req.params.id, { reason: req.body.reason });
    return send(res, {
      ok: true,
      status: user.status,
      banned: user.status !== "active",
      banReason: user.banReason ?? null,
      bannedAt: user.bannedAt ?? null,
    });
  } catch (error) { next(error); }
});

adminRouter.get("/stats", async (_req, res, next) => {
  try {
    const [users, verified, verifiedBadges, banned, courses, competitions, active7d] = await Promise.all([
      User.countDocuments(), User.countDocuments({ emailVerified: true }),
      // Badge count is separate from email verification: only an admin grants it.
      User.countDocuments({ verified: true }), User.countDocuments({ status: "suspended" }),
      Course.countDocuments({ isPublished: true }), Competition.countDocuments({ status: "upcoming" }),
      User.countDocuments({ lastActiveAt: { $gte: new Date(Date.now() - 7 * 86400000) } }),
    ]);
    return send(res, {
      users, verified, verifiedBadges, banned,
      publishedCourses: courses, upcomingCompetitions: competitions, activeLast7Days: active7d,
    });
  } catch (e) { next(e); }
});

adminRouter.get("/users", validateQuery(paginationSchema), async (req, res, next) => {
  try {
    const { page, limit } = req.query as unknown as { page: number; limit: number };
    const query = String(req.query.q ?? "").trim().slice(0, 80);
    const filter: Record<string, unknown> = {};
    if (query) {
      const safe = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { username: { $regex: safe, $options: "i" } },
        { displayName: { $regex: safe, $options: "i" } },
        { email: { $regex: safe, $options: "i" } },
      ];
    }
    if (req.query.status === "banned") filter.status = "suspended";
    if (req.query.status === "active") filter.status = "active";
    if (req.query.verified === "true") filter.verified = true;
    if (req.query.verified === "false") filter.verified = false;
    const [users, total] = await Promise.all([
      User.find(filter)
        .select("username displayName email role status plan emailVerified verified verifiedAt totalXp currentStreak createdAt lastLoginAt bannedAt banReason")
        // Verified students first, then the highest ranked — the same ordering
        // students see in discovery, so the admin list matches the product.
        .sort({ verified: -1, totalXp: -1, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
    ]);
    // Accounts created before XP tracking existed have no totalXp field; the
    // console needs stable numbers rather than undefined.
    return sendPaginated(
      res,
      users.map((u) => ({ ...u, id: String(u._id), totalXp: u.totalXp ?? 0, currentStreak: u.currentStreak ?? 0 })),
      { page, limit, total },
    );
  } catch (e) { next(e); }
});
