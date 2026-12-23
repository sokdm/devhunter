# Prompt 4 — Gamification, XP, Streaks, Rankings, Leagues, Tournaments, Rewards & Administration

Status: **Implemented, built, typechecked and unit-tested. Not yet live-smoke-tested
against MongoDB Atlas** (no database in the sandbox). Deploy per
`documentation/RENDER_DEPLOYMENT.md` and run `npm run seed -w @nexora/api`.

## Platform & hosting
- Database: **MongoDB Atlas** (`MONGODB_URI=mongodb+srv://…`); local dev still
  uses `infrastructure/docker-compose.yml`. The existing root `render.yaml`
  belongs to the old DevHunter app and was left untouched; Nexora has its own
  `nexora/render.yaml` (api + web + admin) with health check `/api/v1/health`.
- Web/admin start scripts now honour `$PORT` (Render assigns ports).

## XP system (`services/xpService.ts`)
- Every award is a backend-validated `XpTransaction` with a unique
  `(user, source, sourceRef)` index — duplicate rewards, retries and farming
  cannot pay twice. Daily caps per source, admin-configurable amounts, and
  lesson/quiz/exam/mission/battle/tournament sources. Client-supplied XP is
  never trusted: lesson XP comes from the lesson, quiz XP from server marking.
- Lifetime XP (`User.totalXp`), weekly and monthly competition points (ledger
  aggregations by `weekKey`/`monthKey`), and tournament scores are separate
  values. Weekly resets never touch lifetime XP, levels, or badges.
- Level-up detection writes `LevelHistory` and sends a notification; level
  thresholds are admin-configurable.

## Streaks (`services/streakService.ts`)
- Time-zone-aware via each user's configured `timeZone` (profile-editable,
  default UTC): streak days are computed with `Intl.DateTimeFormat` in the
  user's zone, never universal UTC midnight. Same-day repeats don't count,
  gaps reset gently (no penalties). Valid activity only: lessons, quizzes,
  exams, missions, battles, tournaments.

## Badges & tiers
- `ACHIEVEMENT_CATALOG` in shared: all 17 requested initial badges with
  categories, rarity, icons and pure `evaluateCondition` logic. Admins can add
  badges (JSON condition) and award/revoke (revocations are audited).
  Achievements are permanent — `UserAchievement` is unique per user+badge.
- Tiers (Newcomer → Global Champion) are earned from level + achievements +
  champion badge, never purchased; permanent reputation is separate from
  weekly rank. Profile shows a Recognition card.

## Leaderboards (`services/leaderboardService.ts`)
- Global (lifetime), weekly, monthly, country, friends, group and subject
  boards — all server-calculated with the documented tie-break (score →
  lifetime XP → streak → username), pagination, and archived weekly history.
  `/rankings` (old demo page) is superseded by `/leaderboard`.

## Weekly reset (`services/weeklyResetService.ts`)
- Monday–Sunday UTC weeks. `finalizeWeek` freezes standings, awards
  gold/silver/bronze + top-ten badges, creates pending-verification rewards,
  and moves leagues. **Idempotent**: a finalized week returns unchanged and
  reward creation is unique-indexed. Admin-triggered via
  `POST /admin/competitions/weekly/finalize` (admin Competitions page).

## Leagues (`services/leagueService.ts`)
- Bronze → Champion with configurable promotion/demotion thresholds; movement
  applied at the weekly reset from each student's rank inside their league;
  history kept per member.

## Tournaments (`services/tournamentService.ts`)
- Full lifecycle state machine (draft → published → registration → active →
  completed → results_verification → rewards_issued → archived), server-side
  eligibility (level, country, verified email), registration caps,
  answer-sheet paper that never leaks `correctAnswer`, server marking,
  ranked finalization, and reward issuance.

## Live quiz battles (`services/battleService.ts`)
- Socket.IO quick matchmaking by subject, 5 synchronized 20-second rounds,
  server-side answer validation with deadline enforcement, 20-second
  disconnect grace, forfeit handling, winner announcement, persisted
  `BattleMatch` history, XP awards and notifications. Group battles use the
  same engine with team tags.

## Prizes, rewards, announcements
- Admin-configurable prizes (physical, books, equipment, sponsored,
  scholarships, badges/titles) with stock and eligibility; reward approval
  flow pending → approved → fulfilled with audit records. Announcements
  target all/country/group/users, respect notification preferences, support
  scheduling, and send Web Push when VAPID keys are configured (otherwise
  in-app only — never faked).

## Administration
- `apps/admin` pages: XP & Levels, Badges, Leagues, Tournaments, Prizes &
  Rewards, Announcements, plus suspend/restore on Users and weekly-reset
  controls on Competitions. All guarded by backend permissions
  (`gamification:manage`, `prize:manage`, `tournament:manage`,
  `announcement:manage`, `user:ban`) — not UI hiding. Sensitive actions write
  audit logs.

## Testing
- `apps/api/tests/gamification.test.ts` (15 tests): week boundaries,
  timezone streak transitions, levels, tie-breaks, league movement, tiers,
  achievement conditions, tournament lifecycle/eligibility, battle scoring,
  XP defaults. Full API suite: **41/41 passed**. Root build and typecheck pass.

## Known limitations
- Battle rooms and matchmaking queues are in-memory: run **one** API instance.
- Weekly reset is admin-triggered (no cron yet); a Render Cron Job calling
  the finalize endpoint is the intended next step.
- No live Atlas smoke test in this sandbox.
