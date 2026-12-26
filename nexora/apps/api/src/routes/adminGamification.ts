import { Router } from "express";
import type { Request } from "express";
import { requireAuth, requirePermission } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { send } from "../utils/response.js";
import { isPlanId, xpRulesUpdateSchema, levelThresholdsSchema, leagueConfigSchema, achievementCreateSchema, tournamentCreateSchema, prizeCreateSchema, announcementCreateSchema, type TournamentStatus } from "@nexora/shared";
import { getSettings, saveSettings } from "../services/gamificationSettings.js";
import { seedAchievements, awardBadge, badgeCatalog } from "../services/achievementService.js";
import { Achievement, UserAchievement, Prize, Reward } from "../models/Gamification.js";
import { User } from "../models/User.js";
import * as tournaments from "../services/tournamentService.js";
import * as prizes from "../services/prizeService.js";
import * as announcements from "../services/announcementService.js";
import * as weeklyReset from "../services/weeklyResetService.js";
import { audit } from "../services/moderationService.js";
import { Competition } from "../models/Competition.js";
import { slugify } from "@nexora/shared";
import { Types } from "mongoose";
import { z } from "zod";

const router = Router();
router.use(requireAuth);

router.get("/gamification/settings", requirePermission("gamification:manage"), async (_req: Request, res, next) => {
  try { send(res, await getSettings()); } catch (e) { next(e); }
});
router.patch("/gamification/xp-rules", requirePermission("gamification:manage"), validateBody(xpRulesUpdateSchema), async (req: Request, res, next) => {
  try {
    const settings = await saveSettings({ xpRules: req.body.rules });
    await audit(new Types.ObjectId(req.user!.id), "gamification.xp_rules", "settings", "xp-rules", { rules: req.body.rules.length });
    send(res, settings);
  } catch (e) { next(e); }
});
router.patch("/gamification/level-thresholds", requirePermission("gamification:manage"), validateBody(levelThresholdsSchema), async (req: Request, res, next) => {
  try {
    const settings = await saveSettings({ levelThresholds: req.body.thresholds });
    await audit(new Types.ObjectId(req.user!.id), "gamification.levels", "settings", "level-thresholds", { levels: req.body.thresholds.length });
    send(res, settings);
  } catch (e) { next(e); }
});
router.patch("/gamification/league-configs", requirePermission("gamification:manage"), validateBody(leagueConfigSchema), async (req: Request, res, next) => {
  try {
    const settings = await saveSettings({ leagueConfigs: req.body.configs });
    await audit(new Types.ObjectId(req.user!.id), "gamification.leagues", "settings", "league-configs", { leagues: req.body.configs.length });
    send(res, settings);
  } catch (e) { next(e); }
});

router.get("/gamification/badges", requirePermission("gamification:manage"), async (_req: Request, res, next) => {
  try { send(res, await badgeCatalog()); } catch (e) { next(e); }
});
router.post("/gamification/badges/seed", requirePermission("gamification:manage"), async (_req: Request, res, next) => {
  try { await seedAchievements(); send(res, { ok: true }); } catch (e) { next(e); }
});
router.post("/gamification/badges", requirePermission("gamification:manage"), validateBody(achievementCreateSchema), async (req: Request, res, next) => {
  try {
    const badge = await Achievement.create(req.body);
    await audit(new Types.ObjectId(req.user!.id), "badge.create", "achievement", req.body.key);
    send(res, badge, 201);
  } catch (e) { next(e); }
});
router.patch("/gamification/badges/:key", requirePermission("gamification:manage"), validateBody(achievementCreateSchema.partial()), async (req: Request, res, next) => {
  try {
    const { key: _key, ...patch } = req.body;
    const badge = await Achievement.findOneAndUpdate({ key: req.params.key }, { $set: patch }, { new: true, runValidators: true });
    if (!badge) throw Object.assign(new Error("Badge not found"), { status: 404 });
    await audit(new Types.ObjectId(req.user!.id), "badge.update", "achievement", req.params.key);
    send(res, badge);
  } catch (e) { next(e); }
});
router.post("/gamification/badges/award", requirePermission("gamification:manage"), validateBody(z.object({ userId: z.string().regex(/^[a-f\\d]{24}$/i), badgeKey: z.string().min(2).max(60) })), async (req: Request, res, next) => {
  try {
    const created = await awardBadge(String(req.body.userId), String(req.body.badgeKey), "awarded", req.user!.id);
    if (!created) throw Object.assign(new Error("User already has this badge"), { status: 409 });
    await audit(new Types.ObjectId(req.user!.id), "badge.award", "user", String(req.body.userId), { badgeKey: req.body.badgeKey });
    send(res, created, 201);
  } catch (e) { next(e); }
});
router.delete("/gamification/badges/:userId/:badgeKey", requirePermission("gamification:manage"), async (req: Request, res, next) => {
  try {
    // Audited correction only — the audit log records the revocation.
    const removed = await UserAchievement.deleteOne({ user: req.params.userId, badgeKey: req.params.badgeKey });
    if (!removed.deletedCount) throw Object.assign(new Error("Badge record not found"), { status: 404 });
    await audit(new Types.ObjectId(req.user!.id), "badge.revoke", "user", req.params.userId, { badgeKey: req.params.badgeKey });
    send(res, { ok: true });
  } catch (e) { next(e); }
});

router.post("/tournaments", requirePermission("tournament:manage"), validateBody(tournamentCreateSchema), async (req: Request, res, next) => {
  try {
    const tournament = await tournaments.createTournament({ _id: new Types.ObjectId(req.user!.id) }, req.body);
    await audit(new Types.ObjectId(req.user!.id), "tournament.create", "tournament", String(tournament._id));
    send(res, tournament, 201);
  } catch (e) { next(e); }
});
router.post("/tournaments/:id/transition", requirePermission("tournament:manage"), validateBody(z.object({ to: z.enum(["draft", "published", "registration", "active", "completed", "results_verification", "rewards_issued", "archived"]) })), async (req: Request, res, next) => {
  try {
    const tournament = await tournaments.transitionTournament({ _id: new Types.ObjectId(req.user!.id) }, req.params.id, req.body.to as TournamentStatus);
    await audit(new Types.ObjectId(req.user!.id), "tournament.transition", "tournament", req.params.id, { to: req.body.to });
    send(res, tournament);
  } catch (e) { next(e); }
});
router.post("/tournaments/:id/finalize-results", requirePermission("tournament:manage"), async (req: Request, res, next) => {
  try {
    const result = await tournaments.finalizeTournamentResults({ _id: new Types.ObjectId(req.user!.id) }, req.params.id);
    await audit(new Types.ObjectId(req.user!.id), "tournament.results_finalize", "tournament", req.params.id, { ranked: result.ranked });
    send(res, result);
  } catch (e) { next(e); }
});
router.post("/tournaments/:id/issue-rewards", requirePermission("tournament:manage"), async (req: Request, res, next) => {
  try {
    const result = await tournaments.issueTournamentRewards({ _id: new Types.ObjectId(req.user!.id) }, req.params.id);
    await audit(new Types.ObjectId(req.user!.id), "tournament.rewards_issue", "tournament", req.params.id, { issued: result.issued });
    send(res, result);
  } catch (e) { next(e); }
});

router.get("/prizes", requirePermission("prize:manage"), async (_req: Request, res, next) => {
  try { send(res, await prizes.listPrizes()); } catch (e) { next(e); }
});
router.post("/prizes", requirePermission("prize:manage"), validateBody(prizeCreateSchema), async (req: Request, res, next) => {
  try {
    const prize = await prizes.createPrize(req.body);
    await audit(new Types.ObjectId(req.user!.id), "prize.create", "prize", String(prize._id));
    send(res, prize, 201);
  } catch (e) { next(e); }
});
router.patch("/prizes/:id", requirePermission("prize:manage"), validateBody(prizeCreateSchema.partial()), async (req: Request, res, next) => {
  try {
    const prize = await prizes.updatePrize(req.params.id, req.body);
    await audit(new Types.ObjectId(req.user!.id), "prize.update", "prize", req.params.id);
    send(res, prize);
  } catch (e) { next(e); }
});
router.get("/rewards", requirePermission("prize:manage"), async (req: Request, res, next) => {
  try { send(res, await prizes.listRewards(typeof req.query.status === "string" ? { status: req.query.status } : undefined)); } catch (e) { next(e); }
});
router.post("/rewards/:id/:action", requirePermission("prize:manage"), validateBody(z.object({ note: z.string().max(1000).optional() })), async (req: Request, res, next) => {
  try { send(res, await prizes.transitionReward({ _id: new Types.ObjectId(req.user!.id) }, req.params.id, req.params.action as "verify" | "approve" | "fulfill" | "reject" | "cancel", req.body?.note)); } catch (e) { next(e); }
});
router.post("/rewards/manual", requirePermission("prize:manage"), validateBody(z.object({ userId: z.string().regex(/^[a-f\\d]{24}$/i), prizeId: z.string().regex(/^[a-f\\d]{24}$/i).optional(), note: z.string().max(1000).optional() })), async (req: Request, res, next) => {
  try { send(res, await prizes.awardManualReward({ _id: new Types.ObjectId(req.user!.id) }, String(req.body.userId), req.body.prizeId, req.body.note), 201); } catch (e) { next(e); }
});

router.get("/announcements", requirePermission("announcement:manage"), async (_req: Request, res, next) => {
  try { send(res, await announcements.listAnnouncements()); } catch (e) { next(e); }
});
router.post("/announcements", requirePermission("announcement:manage"), validateBody(announcementCreateSchema), async (req: Request, res, next) => {
  try { send(res, await announcements.createAnnouncement({ _id: new Types.ObjectId(req.user!.id) }, req.body), 201); } catch (e) { next(e); }
});
router.post("/announcements/:id/send", requirePermission("announcement:manage"), async (req: Request, res, next) => {
  try {
    const result = await announcements.sendAnnouncement(req.params.id);
    await audit(new Types.ObjectId(req.user!.id), "announcement.send", "announcement", req.params.id);
    send(res, result);
  } catch (e) { next(e); }
});

/**
 * Events an administrator can publish without touching the database: weekly
 * competitions (which feed the catalogue and the dashboard) and tournaments.
 */
const eventCreateSchema = z.object({
  title: z.string().trim().min(3).max(140),
  subject: z.string().trim().min(2).max(40),
  description: z.string().trim().max(1000).optional(),
  format: z.string().trim().max(120).optional(),
  prizeDescription: z.string().trim().max(300).optional(),
  startsAt: z.string().datetime({ offset: true }).or(z.string().min(10)),
  durationMinutes: z.coerce.number().int().min(5).max(60 * 24 * 14).default(60),
});

router.get("/events", requirePermission("competition:manage"), async (_req: Request, res, next) => {
  try {
    const competitions = await Competition.find().sort({ startsAt: -1 }).limit(50).lean();
    return send(res, {
      competitions: competitions.map((c) => ({ ...c, id: String(c._id), startsAt: c.startsAt, endsAt: c.endsAt })),
    });
  } catch (e) { next(e); }
});

router.post("/events", requirePermission("competition:manage"), validateBody(eventCreateSchema), async (req: Request, res, next) => {
  try {
    const body = req.body as z.infer<typeof eventCreateSchema>;
    const startsAt = new Date(body.startsAt);
    if (Number.isNaN(startsAt.getTime())) throw Object.assign(new Error("The start date could not be read."), { status: 400 });
    const endsAt = new Date(startsAt.getTime() + body.durationMinutes * 60_000);
    const base = slugify(body.title) || "event";
    let slug = base;
    for (let suffix = 2; await Competition.exists({ slug }); suffix += 1) slug = `${base}-${suffix}`;
    const competition = await Competition.create({
      slug,
      title: body.title,
      description: body.description,
      subject: body.subject,
      format: body.format ?? "Timed quiz · global leaderboard",
      prizeDescription: body.prizeDescription,
      startsAt,
      endsAt,
      status: startsAt.getTime() > Date.now() ? "upcoming" : "live",
    });
    await audit(new Types.ObjectId(req.user!.id), "event.create", "competition", String(competition._id), { title: body.title });
    return send(res, { id: String(competition._id), title: competition.title, slug: competition.slug, startsAt: competition.startsAt, endsAt: competition.endsAt, status: competition.status }, 201);
  } catch (e) { next(e); }
});

router.patch("/events/:id", requirePermission("competition:manage"), validateBody(z.object({ status: z.enum(["upcoming", "live", "ended"]) })), async (req: Request, res, next) => {
  try {
    const competition = await Competition.findByIdAndUpdate(req.params.id, { $set: { status: req.body.status } }, { new: true });
    if (!competition) throw Object.assign(new Error("Event not found"), { status: 404 });
    return send(res, { id: String(competition._id), status: competition.status });
  } catch (e) { next(e); }
});

router.post("/competitions/weekly/finalize", requirePermission("competition:manage"), validateBody(z.object({ weekKey: z.string().regex(/^\\d{4}-\\d{2}-\\d{2}$/).optional() })), async (req: Request, res, next) => {
  try { send(res, await weeklyReset.finalizeWeek(String(req.body.weekKey ?? await weeklyReset.previousWeekKey()), req.user!.id)); } catch (e) { next(e); }
});
router.post("/competitions/weekly/archive", requirePermission("competition:manage"), validateBody(z.object({ weekKey: z.string().regex(/^\\d{4}-\\d{2}-\\d{2}$/) })), async (req: Request, res, next) => {
  try { send(res, await weeklyReset.archiveWeek(String(req.body.weekKey), req.user!.id)); } catch (e) { next(e); }
});

// User management: suspend / ban / restore (audited, backend-enforced).
router.post("/users/:id/suspend", requirePermission("user:ban"), async (req: Request, res, next) => {
  try {
    if (String(req.params.id) === req.user!.id) throw Object.assign(new Error("You cannot suspend your own account"), { status: 400 });
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { $set: { status: "suspended", bannedAt: new Date(), bannedBy: new Types.ObjectId(req.user!.id), banReason: String(req.body?.reason ?? "Suspended by an administrator").slice(0, 300), refreshTokens: [] } },
      { new: true },
    );
    if (!user) throw Object.assign(new Error("User not found"), { status: 404 });
    await audit(new Types.ObjectId(req.user!.id), "user.suspend", "user", req.params.id);
    send(res, { ok: true, status: user.status });
  } catch (e) { next(e); }
});
// Plan changes are the only way to grant Go/Pro/Plus until billing is connected.
// Prices are deliberately not part of the application; this endpoint just moves
// an account onto an existing entitlement tier and audits the change.
router.patch("/users/:id/plan", requirePermission("admin:write"), validateBody(z.object({ plan: z.enum(["free", "go", "pro", "plus"]) })), async (req: Request, res, next) => {
  try {
    if (!isPlanId(req.body.plan)) throw Object.assign(new Error("Unknown plan"), { status: 400 });
    const user = await User.findByIdAndUpdate(req.params.id, { $set: { plan: req.body.plan, planUpdatedAt: new Date() } }, { new: true });
    if (!user) throw Object.assign(new Error("User not found"), { status: 404 });
    await audit(new Types.ObjectId(req.user!.id), "user.plan", "user", req.params.id, { plan: req.body.plan });
    send(res, { ok: true, plan: user.plan });
  } catch (e) { next(e); }
});

router.post("/users/:id/restore", requirePermission("user:ban"), async (req: Request, res, next) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { $set: { status: "active" }, $unset: { bannedAt: 1, bannedBy: 1, banReason: 1 } },
      { new: true },
    );
    if (!user) throw Object.assign(new Error("User not found"), { status: 404 });
    await audit(new Types.ObjectId(req.user!.id), "user.restore", "user", req.params.id);
    send(res, { ok: true, status: user.status });
  } catch (e) { next(e); }
});

export default router;
