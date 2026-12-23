import { Router } from "express";
import type { Request } from "express";
import { requireAuth } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { send } from "../utils/response.js";
import { missionClaimSchema, type TournamentStatus } from "@nexora/shared";
import { loadMe } from "../services/communityHelpers.js";
import { levelProgress, myXpHistory, myLevelHistory, myCompetitionPoints } from "../services/xpService.js";
import { getMyStreak } from "../services/streakService.js";
import { myBadges, badgeCatalog } from "../services/achievementService.js";
import { myLeague, leagueStandings } from "../services/leagueService.js";
import * as leaderboard from "../services/leaderboardService.js";
import * as tournaments from "../services/tournamentService.js";
import * as prizes from "../services/prizeService.js";
import * as missions from "../services/missionService.js";
import * as battles from "../services/battleService.js";
import { tierFor } from "@nexora/shared";
import { UserAchievement } from "../models/Gamification.js";
import { levelForXp } from "@nexora/shared";

const router = Router();
router.use(requireAuth);

router.get("/me/summary", async (req: Request, res, next) => {
  try {
    const me = await loadMe(req.user!.id);
    const [level, streak, points, badges, league] = await Promise.all([
      levelProgress(String(me._id)), getMyStreak(String(me._id)), myCompetitionPoints(String(me._id)), myBadges(String(me._id)), myLeague(String(me._id)),
    ]);
    const hasChampion = badges.some((b: any) => ["gold_champion", "silver_champion", "bronze_champion"].includes(b.badgeKey));
    const tier = tierFor(level.level, badges.length, hasChampion);
    send(res, { level, streak, points, badges: badges.map((b: any) => b.definition).filter(Boolean), league: league.league, tier, user: { id: String(me._id), username: me.username, displayName: me.displayName, totalXp: me.totalXp } });
  } catch (e) { next(e); }
});

router.get("/me/xp-history", async (req: Request, res, next) => {
  try { send(res, await myXpHistory(req.user!.id, Number(req.query.limit) || 30)); } catch (e) { next(e); }
});
router.get("/me/level-history", async (req: Request, res, next) => {
  try { send(res, await myLevelHistory(req.user!.id)); } catch (e) { next(e); }
});
router.get("/me/streak", async (req: Request, res, next) => {
  try { send(res, await getMyStreak(req.user!.id)); } catch (e) { next(e); }
});
router.get("/me/badges", async (req: Request, res, next) => {
  try { send(res, await myBadges(req.user!.id)); } catch (e) { next(e); }
});
router.get("/badges/catalog", async (_req: Request, res, next) => {
  try { send(res, await badgeCatalog()); } catch (e) { next(e); }
});
router.get("/me/league", async (req: Request, res, next) => {
  try { send(res, await myLeague(req.user!.id)); } catch (e) { next(e); }
});
router.get("/leagues/:league", async (req: Request, res, next) => {
  try { send(res, await leagueStandings(req.params.league, Number(req.query.page) || 1, Number(req.query.limit) || 20)); } catch (e) { next(e); }
});

router.get("/leaderboards/global", async (req: Request, res, next) => {
  try { send(res, await leaderboard.lifetimeLeaderboard(Number(req.query.page) || 1, Number(req.query.limit) || 20)); } catch (e) { next(e); }
});
router.get("/leaderboards/weekly", async (req: Request, res, next) => {
  try { send(res, await leaderboard.weeklyLeaderboard(Number(req.query.page) || 1, Number(req.query.limit) || 20)); } catch (e) { next(e); }
});
router.get("/leaderboards/monthly", async (req: Request, res, next) => {
  try { send(res, await leaderboard.monthlyLeaderboard(Number(req.query.page) || 1, Number(req.query.limit) || 20)); } catch (e) { next(e); }
});
router.get("/leaderboards/country", async (req: Request, res, next) => {
  try { send(res, await leaderboard.countryLeaderboard(String(req.query.country ?? ""), Number(req.query.page) || 1, Number(req.query.limit) || 20)); } catch (e) { next(e); }
});
router.get("/leaderboards/friends", async (req: Request, res, next) => {
  try { send(res, await leaderboard.friendsLeaderboard(req.user!.id, Number(req.query.page) || 1, Number(req.query.limit) || 20)); } catch (e) { next(e); }
});
router.get("/leaderboards/group/:id", async (req: Request, res, next) => {
  try { send(res, await leaderboard.groupLeaderboard(req.params.id, Number(req.query.page) || 1, Number(req.query.limit) || 20)); } catch (e) { next(e); }
});
router.get("/leaderboards/subject", async (req: Request, res, next) => {
  try { send(res, await leaderboard.subjectLeaderboard(String(req.query.subject ?? "General"), Number(req.query.page) || 1, Number(req.query.limit) || 20)); } catch (e) { next(e); }
});
router.get("/leaderboards/history", async (req: Request, res, next) => {
  try { send(res, await leaderboard.weeklyHistory(Number(req.query.limit) || 10)); } catch (e) { next(e); }
});
router.get("/leaderboards/weekly/status", async (_req: Request, res, next) => {
  try { send(res, await leaderboard.weeklyCompetitionStatus()); } catch (e) { next(e); }
});

router.get("/tournaments", async (req: Request, res, next) => {
  try { send(res, await tournaments.listTournaments(typeof req.query.status === "string" ? req.query.status : undefined)); } catch (e) { next(e); }
});
router.get("/tournaments/:id", async (req: Request, res, next) => {
  try { send(res, await tournaments.getTournament(req.params.id)); } catch (e) { next(e); }
});
router.post("/tournaments/:id/register", async (req: Request, res, next) => {
  try { send(res, await tournaments.registerForTournament(req.user!.id, req.params.id), 201); } catch (e) { next(e); }
});
router.get("/tournaments/:id/paper", async (req: Request, res, next) => {
  try { send(res, await tournaments.tournamentPaper(req.params.id, req.user!.id)); } catch (e) { next(e); }
});
router.post("/tournaments/:id/submit", async (req: Request, res, next) => {
  try { send(res, await tournaments.submitTournamentAnswers(req.user!.id, req.params.id, req.body?.answers ?? {}, req.body?.timeSpentSeconds)); } catch (e) { next(e); }
});
router.get("/tournaments/me/entries", async (req: Request, res, next) => {
  try { send(res, await tournaments.myTournamentEntries(req.user!.id)); } catch (e) { next(e); }
});

router.get("/rewards/mine", async (req: Request, res, next) => {
  try { send(res, await prizes.myRewards(req.user!.id)); } catch (e) { next(e); }
});
router.get("/prizes", async (req: Request, res, next) => {
  try { send(res, await prizes.listPrizes(typeof req.query.status === "string" ? req.query.status : "active")); } catch (e) { next(e); }
});

router.get("/missions", async (req: Request, res, next) => {
  try { send(res, await missions.dailyMissions(req.user!.id)); } catch (e) { next(e); }
});
router.post("/missions/claim", validateBody(missionClaimSchema), async (req: Request, res, next) => {
  try { send(res, await missions.claimMission(req.user!.id, req.body.missionId)); } catch (e) { next(e); }
});

router.get("/battles/history", async (req: Request, res, next) => {
  try { send(res, await battles.battleHistory(req.user!.id)); } catch (e) { next(e); }
});
router.post("/battles/schedule", async (req: Request, res, next) => {
  try {
    const me = await loadMe(req.user!.id);
    send(res, await battles.createScheduledBattle({ _id: me._id, username: me.username }, req.body), 201);
  } catch (e) { next(e); }
});

export default router;
