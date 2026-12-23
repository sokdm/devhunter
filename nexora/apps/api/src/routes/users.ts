import { Router } from "express";
import { paginationSchema, privacySettingsSchema, profileUpdateSchema } from "@nexora/shared";
import { validateBody, validateQuery } from "../middleware/validate.js";
import { requireAuth, optionalAuth } from "../middleware/auth.js";
import { send, sendPaginated, notFound } from "../utils/response.js";
import { User } from "../models/User.js";
import { levelForXp } from "@nexora/shared";
import { toPublicUser } from "../services/authService.js";

export const usersRouter = Router();

usersRouter.get("/me", requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.user!.id).lean();
    if (!user) return next(notFound("User not found"));
    return send(res, { user: toPublicUser(user as Record<string, unknown>) });
  } catch (e) { next(e); }
});

usersRouter.patch("/me/profile", requireAuth, validateBody(profileUpdateSchema), async (req, res, next) => {
  try {
    const user = await User.findByIdAndUpdate(req.user!.id, { $set: req.body }, { new: true }).lean();
    if (!user) return next(notFound("User not found"));
    return send(res, { user: toPublicUser(user as Record<string, unknown>) });
  } catch (e) { next(e); }
});

usersRouter.get("/me/privacy", requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.user!.id).select("privacy").lean();
    if (!user) return next(notFound("User not found"));
    return send(res, { privacy: user.privacy });
  } catch (e) { next(e); }
});

usersRouter.patch("/me/privacy", requireAuth, validateBody(privacySettingsSchema), async (req, res, next) => {
  try {
    const set: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(req.body)) set[`privacy.${k}`] = v;
    const user = await User.findByIdAndUpdate(req.user!.id, { $set: set }, { new: true }).lean();
    if (!user) return next(notFound("User not found"));
    return send(res, { privacy: user.privacy });
  } catch (e) { next(e); }
});

// Public profile — respects privacy settings.
usersRouter.get("/:username", optionalAuth, async (req, res, next) => {
  try {
    const user = await User.findOne({ username: String(req.params.username).toLowerCase(), status: "active" }).lean();
    if (!user) return next(notFound("Student not found"));
    const isSelf = req.user?.id === String(user._id);
    const privacy = user.privacy ?? {};
    if (privacy.profileVisibility === "private" && !isSelf) return next(notFound("Student not found"));
    const level = levelForXp(user.totalXp ?? 0);
    const higher = await User.countDocuments({ totalXp: { $gt: user.totalXp ?? 0 } });
    const data: Record<string, unknown> = {
      id: String(user._id), username: user.username, displayName: user.displayName,
      avatarUrl: user.avatarUrl, level: level.level, levelName: level.name,
      totalXp: user.totalXp ?? 0, subjectsOfInterest: user.subjectsOfInterest ?? [],
      learningGoals: user.learningGoals ?? [], educationLevel: user.educationLevel,
      badges: [], achievements: [], isOnboarded: user.onboardingCompleted,
    };
    if (isSelf || privacy.showCountry !== false) data.country = user.country;
    if (isSelf || privacy.showStreak !== false) data.currentStreak = user.currentStreak ?? 0;
    if (isSelf || privacy.showRankings !== false) data.weeklyRank = higher + 1;
    if (isSelf || privacy.showAchievements !== false) data.achievements = [];
    if (isSelf && privacy.showEmail) data.email = user.email;
    return send(res, data);
  } catch (e) { next(e); }
});

usersRouter.get("/", requireAuth, validateQuery(paginationSchema), async (req, res, next) => {
  try {
    const { page, limit } = req.query as unknown as { page: number; limit: number };
    const [users, total] = await Promise.all([
      User.find({ status: "active" }).select("username displayName avatarUrl country totalXp currentStreak role").sort({ totalXp: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      User.countDocuments({ status: "active" }),
    ]);
    return sendPaginated(res, users.map((u) => ({ ...u, id: String(u._id) })), { page, limit, total });
  } catch (e) { next(e); }
});
