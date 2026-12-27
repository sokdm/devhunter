# Nexora API — v1 reference (Prompt 1)

Base URL: `http://localhost:4000/api/v1` locally.

The student web app never calls that URL from the browser. It calls its own
origin at `/api/v1/*`; the Next.js route handler
(`apps/web/src/app/api/v1/[...path]/route.ts`) proxies to the API resolved at
runtime from the server environment (`API_URL`, falling back to
`http://localhost:4000/api/v1` outside production). The admin console still uses
`NEXT_PUBLIC_API_URL`, which is inlined at build time.

## Conventions

- Success: `{ "success": true, "data": … }` · Paginated: adds `meta: { page, limit, total, totalPages }`
- Error: `{ "success": false, "error": { "code", "message", "details?" } }`
- Auth: HttpOnly cookies (`nexora_access`, `nexora_refresh`) or `Authorization: Bearer <access token>`.
- Rate limits: 300 req / 15 min generally, 30 / 15 min on `/auth`.

## Endpoints

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/health` | — | DB readiness (200 / 503) |
| GET | `/health/ready` | — | Readiness probe |
| POST | `/auth/register` | — | Creates user, sends verification email |
| POST | `/auth/login` | — | Issues cookie session |
| POST | `/auth/logout` | cookie | Revokes refresh token |
| POST | `/auth/refresh` | cookie | Rotates refresh token |
| GET | `/auth/me` | cookie | Current user |
| POST | `/auth/verify-email` | — | `{ token }` |
| POST | `/auth/forgot-password` | — | Never reveals account existence |
| POST | `/auth/reset-password` | — | `{ token, password }` |
| PATCH | `/auth/onboarding` | cookie | Username, display name, country, language, level, subjects, goals, avatar, `showCountry` |
| GET | `/users/me` | cookie | |
| PATCH | `/users/me/profile` | cookie | |
| GET / PATCH | `/users/me/privacy` | cookie | Visibility controls |
| GET | `/users/:username` | optional | Public profile, privacy-filtered |
| GET | `/users` | cookie | Paginated (for rankings) |
| GET | `/dashboard` | cookie | XP/level/streak/rank/missions/recommendations/competitions |
| GET | `/catalog/courses` | — | Falls back to built-in demo catalogue if DB is empty |
| GET | `/catalog/competitions` | — | Upcoming only; no winners invented |
| GET | `/admin/stats` | `admin:read` | Real MongoDB counts |
| GET | `/admin/users` | `admin:read` | Paginated user list |

## AI Tutor / Adaptive Interactive Learning Engine (AILE)

All tutor routes require an authenticated session; subscription limits are enforced in the API, not the browser.

| Method | Path | Notes |
|---|---|---|
| GET | `/tutor/plans` | Public plan catalogue (limits/features, no prices) |
| GET | `/tutor/entitlements` | Plan, features, limits, usage, remaining, reset time |
| GET | `/tutor/usage` | Plan-aware AI/visual/quiz usage |
| GET | `/tutor/models` | Gemini-first model catalogue for the caller's plan + the illustration model |
| POST | `/tutor/lessons` | Generate a validated structured lesson (JSON) |
| POST | `/tutor/lessons/stream` | SSE: `stage` events then one validated `lesson` |
| GET | `/tutor/lessons/:id` | Stored lesson, sanitised for the caller's plan + attempts |
| POST | `/tutor/lessons/:id/quiz` | Server-side marking, returns results/explanations |
| POST | `/tutor/lessons/:id/progress` | Block progress, completion, bookmark |
| DELETE | `/tutor/lessons/:id` | Delete a saved lesson + its attempts |
| GET | `/tutor/history` | Saved lessons, quiz scores, bookmarks |
| POST | `/tutor/uploads` | Raw body + `Content-Type`/`X-File-Name`; images, text, CSV, JSON |
| GET | `/tutor/conversations` | Existing tutor conversations |
| PATCH/DELETE | `/tutor/conversations/:id` | Rename / delete a conversation |
| POST | `/tutor/messages`, `/tutor/messages/stream` | Existing conversational tutor (plan-aware limits) |
| POST | `/tutor/transcribe`, `/tutor/speech` | OpenRouter STT, and TTS through OpenRouter `/audio/speech` (`elevenlabs/eleven-v3`, voice `Rachel`) with a direct ElevenLabs key as fallback |
| PATCH | `/admin/users/:id/plan` | `admin:write`; audited plan change (`free`/`go`/`pro`/`plus`)

## AI quiz lab

| Method | Endpoint | Notes |
|---|---|---|
| GET | `/quiz/catalog` | Class levels, formats, subjects/topics already in the bank, plan limits and how many builds are left today |
| POST | `/quiz/sessions` | `{classLevel, subject, topic, difficulty, count, formats[], timed, secondsPerQuestion}` → private quiz id. Answers come from the approved bank first; only the shortfall is AI-written and verified |
| GET | `/quiz/performance` | Totals, accuracy per topic, weak/strong topics, recommendations, recent attempts |
| GET | `/quiz/recommendations` | Weak topics + next practice suggestions |
| GET | `/quiz/daily` · POST `/quiz/daily/start` | Today's challenge (deterministic per UTC day, one per student) |
| GET | `/quiz/leaderboard` | Daily-challenge leaderboard for a given `day` |
| GET | `/admin/quizzes/stats` · `/analytics` | Bank monitoring: generated/published/drafts/flagged, calibration, generation runs; attempt and topic analytics |
| GET | `/admin/quizzes/questions` | Paginated quality queue (`status`, `q`) |
| PATCH | `/admin/quizzes/questions/:id` | `{action: approve\|flag\|reject}` |
| POST | `/admin/quizzes/bank/expand` | Pre-generate questions for a topic students keep requesting |

Wrong answers never travel with a lesson: quiz blocks are serialised as `publicQuiz` with answers stripped, and marking happens in `POST /tutor/lessons/:id/quiz`.

## Running

```sh
cd nexora
cp .env.example apps/api/.env   # then set MONGODB_URI (Atlas or local Docker) + JWT secrets
npm install
npm run dev:web                 # :3000  (terminal 1)
npm run dev -w @nexora/api      # :4000  (terminal 2)  — or: npm run dev
npm run seed -w @nexora/api     # optional catalog + admin seed
```

## Prompt 2 endpoints

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET / POST / PATCH | `/subjects` | admin `subject:manage` for writes | Configurable subjects & categories |
| POST | `/learning/courses` | `course:create` | Create course |
| POST | `/learning/courses/:id/modules` | `course:create` | |
| POST | `/learning/courses/:id/lessons` | `lesson:create` | Content blocks + prerequisites |
| GET | `/learning/courses/:id/path` | cookie | Locked / available / completed states |
| GET / POST | `/learning/lessons/:id[/start|/complete|/bookmark]` | cookie | |
| GET | `/learning/daily` · `/learning/recommendations` · `/learning/history` · `/learning/bookmarks` | cookie | Daily goals, adaptive rules, history |
| GET / POST | `/quizzes` · `/quizzes/questions` · `/quizzes/questions/review` | writers `quiz:create` | Question bank + AI draft review |
| POST | `/quizzes/:id/start` | cookie | Server picks & shuffles questions, strips answers |
| POST | `/quizzes/attempts/:id/answers` · `/submit` | owner | Autosave; server marks only |
| GET / POST / PATCH | `/exams` · `/exams/:id/register|start` | writers `exam:create` | Sections, schedule, registration |
| POST | `/exams/attempts/:id/answers|/submit` | owner | Deadline enforced server-side |
| PATCH | `/exams/attempts/:id/questions/:index/mark` | `exam:mark` | Manual marking of written answers |
| GET / POST | `/tutor/models` · `/tutor/usage` · `/tutor/messages` · `/tutor/messages/stream` (SSE) · `/tutor/speech` · `/tutor/transcribe` · `/tutor/conversations` | cookie | OpenRouter chat, Tessa's ElevenLabs voice via OpenRouter speech, and Scribe transcription via backend only; daily turn limit |
| POST | `/ai/generate-quiz` | cookie | Drafts only — requires review |
| GET | `/analytics` | cookie | Subject/topic performance, improvement |
| GET / PATCH | `/notifications` · `/notifications/preferences` | cookie | In-app notifications + preferences |

## Prompt 3 — Community

| Endpoint | Description |
|---|---|
| GET /community/overview | Public community dashboard: online now, members, messages today, latest Nexora AI announcements |
| GET/POST /community/channels, PATCH /community/channels/:id | List, create, edit channels (moderators only for writes) |
| POST /community/channels/:id/moderators, DELETE .../:username | Channel moderator management |
| GET/POST /community/channels/:id/messages, /pinned, /poll | Channel history, pinned, polls. Message `kind` is `text \| resource \| image \| voice \| sticker \| poll`; media kinds require a `resource` attachment. Tagging `@AI` in a message posts an answer from the verified Nexora AI account. |
| POST /community/channels/:id/messages/:messageId/react, /poll, /pin | Reactions, poll votes, pinning |
| PATCH /admin/users/:id/verify | Grant or remove the blue verified-student badge (audited) |
| GET /admin/community/channels, /admin/community/messages | Admin community console: channel list and recent messages |
| POST /admin/community/broadcast | Publish a channel message/pin as the verified Nexora AI account |
| GET/POST /community/groups/:id/messages, /poll, /pinned | Group chat history and posts |
| GET/POST /friends, /friends/requests, DELETE /friends/:identifier | Friend lifecycle |
| GET /friends/:identifier/mutual | Mutual friends (privacy-gated) |
| GET/POST/PATCH /groups, /groups/:id, /join, /invite, /leave, /archive | Group lifecycle |
| POST /groups/:id/requests/:userId/respond, PATCH/DELETE /groups/:id/members/:userId | Join approvals and roles |
| GET /discover/students, /discover/groups, /discover/students/:identifier | Discovery and social profiles |
| POST/GET /moderation/reports, /blocks, /mutes, /warnings, /restrictions, /suspensions, /appeals, /audit-log | Moderation and safety |
| POST/GET /presence/status, /presence/bulk, /presence/groups/:id | Presence |
| Socket.IO: channel:join, group:join, chat:send, presence:set | Realtime, JWT-authenticated and room-authorized |

## Prompt 4 — Gamification & competitions

| Endpoint | Description |
|---|---|
| GET /gamification/me/summary, /me/xp-history, /me/level-history, /me/streak, /me/badges, /me/league | Personal gamification state |
| GET /gamification/leaderboards/{global,weekly,monthly,country,friends,group/:id,subject,history} | Server-calculated leaderboards |
| GET/POST /gamification/tournaments, /:id/register, /:id/paper, /:id/submit | Tournament participation |
| GET /gamification/rewards/mine, /prizes, /missions, POST /missions/claim | Rewards, prizes, daily missions |
| GET /gamification/battles/history, POST /battles/schedule | Battle history |
| Socket.IO: battle:quick, battle:join-room, battle:answer, battle:leave | Live quiz battles |
| GET/PATCH /admin/gamification/* | XP rules, level thresholds, league configs, badges |
| POST /admin/tournaments, /:id/transition, /:id/finalize-results, /:id/issue-rewards | Tournament administration |
| GET/POST/PATCH /admin/prizes, /admin/rewards, POST /admin/rewards/:id/:action | Prizes and reward approvals |
| GET/POST /admin/announcements, POST /:id/send | Announcements |
| POST /admin/competitions/weekly/finalize, /archive | Weekly competition reset |
| POST /admin/users/:id/suspend, /restore | User management (audited) |
