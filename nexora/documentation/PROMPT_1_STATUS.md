# Prompt 1 — Foundation status

Status: **Built and verified locally. Awaiting review/approval before Prompt 2.**

## Completed

- [x] Monorepo: `apps/web`, `apps/api`, `apps/admin`, `packages/shared`, `infrastructure`, `documentation`
- [x] Design system: brand colours, typography, radius/shadows, Button/Card/forms/Modal/Dropdown/Empty/Error/Loading states, light + dark themes, Lucide icons
- [x] Generated Nexora logo (web + admin + PWA icons)
- [x] Public site: landing, about, features, categories, how-it-works, competitions, community overview, FAQ, contact, privacy, terms, guidelines, login, registration
- [x] Auth: register, login, logout, refresh rotation, email verification, password recovery, bcrypt hashing, HttpOnly cookies, onboarding (username, display name, email, country, language, level, subjects, goals, avatar)
- [x] Roles & permissions: student, group moderator, community moderator, instructor, admin, super-admin — enforced in the API
- [x] Dashboard: welcome, avatar, level, XP, streak, ranks, missions, recommended lessons, achievements (empty until real), upcoming competitions, AI-tutor shortcut, community activity — demo data only when the API is unavailable and labelled as such
- [x] Navigation: Home, Learn, Rankings, Community, Profile + global search + notification centre; desktop/tablet/mobile
- [x] Profile: avatar, username, display name, country (privacy-gated), level, XP, badges/achievements, streak, interests, ranks, privacy settings
- [x] PWA: manifest, icons, service worker, app-shell cache, offline page, install prompt, update-friendly headers
- [x] API foundation: `/api/v1`, envelope, validation, auth, rate limiting, helmet, CORS, logging, health checks, pagination, central error handling
- [x] Database: Mongoose models with validation/indexes/references; seed script (catalog only — no fabricated users, winners or scores)
- [x] Verification: shared + API typechecks, API build, web build (26 routes), admin build (5 routes), 7 API tests passing

## Outstanding / later prompts

- Real lesson/quiz content and lesson player (Prompt 2+)
- AI tutor chat + voice-to-voice (Prompt 3+; OpenRouter stub returns 503 until configured)
- Public chat, private study groups, friends (realtime release)
- Full competition brackets, scoring, rewards, leaderboards (later)
- Push notifications: Web Push (VAPID) and FCM configuration (later)
- Media uploads: Cloudinary wiring (503 until configured)
- Redis/BullMQ background jobs (when async work is introduced)
- Native Flutter apps (later, against this API)

## Known limitations

- No MongoDB was available in this sandbox, so register/login were verified by build + unit tests, not a live DB smoke test. Run `npm run seed -w @nexora/api` against Atlas/local Docker, then exercise the auth flows.
- Contact form is local-only (inbox ships with the notifications release).
- Gmail was connected in this workspace but is left **off** for this conversation — no Gmail features were used.
