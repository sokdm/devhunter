# Prompt 5 — integration and production readiness

Date: 2026-12-23

## Completed in this pass

- Added a source audit with severity-ranked security, privacy, integration, performance, and operational findings in `PROMPT_5_AUDIT.md`.
- Removed lesson exercise answer keys and explanations from student lesson API responses.
- Lesson completion now requires a published lesson, an existing started progress record, and completed prerequisites. XP remains ledger-deduplicated and a second completion request does not award it again.
- Production API configuration now fails closed when `ALLOWED_ORIGINS` is empty. Configure the exact student and admin origins.
- Reworked the PWA service worker so it does not persist API responses or private account routes. It uses a versioned public/static cache and offline fallback.
- Added iOS Safari Add to Home Screen guidance and session-persistent install-prompt dismissal.
- Added a regression test for student lesson payload answer-key removal.
- Fast-forwarded the local checkout to the remote `main` before changes.

## Not completed or not verified

- Full prompt acceptance is not met. Build, typecheck, and API tests could not run: `npm ci` repeatedly stalled without completing and left `node_modules/.bin/tsc.cmd` absent. The initial check therefore failed before compiling source. No successful automated verification is claimed.
- Database-backed journeys, SMTP, OpenRouter, Web Push, Cloudinary, Socket.IO, browser install, iOS, Android, and production backup/restore were not live-tested. These need service credentials and test infrastructure.
- Operational monitoring is incomplete: the admin dashboard exposes database-backed counts, but not full realtime, AI provider, worker, error-rate, and audit-event observability.
- Weekly ranking finalization remains manual. In-memory battle matchmaking/presence state requires a single API instance.
- Lesson exercises are still not server-graded or persisted; the API now hides answers, but a future exercise submission endpoint is needed for trusted completion criteria.
- Age/consent policy, student data export and deletion lifecycle, and market-specific child privacy obligations need product/legal decisions and implementation review before launch to younger users.
- No claim is made that the platform is production-ready. Treat this as a test deployment candidate after dependencies install and automated checks pass.

## Deployment for a private test

Follow `RENDER_DEPLOYMENT.md` to create MongoDB Atlas plus three Render services (API, student web, admin). Use exact origins in `ALLOWED_ORIGINS`, unique production JWT secrets, and a private Atlas database user. Keep the API at one instance while battle state is in memory. Seed a test admin once, then remove seed credentials. Add SMTP for verification and password reset; OpenRouter, VAPID, and Cloudinary are optional for the respective features. Do not open public student registration until test journeys and privacy/safety requirements have been reviewed.

## Recovery and next steps

1. Resolve npm registry access and run `npm ci` from `nexora/`.
2. Run `npm run build`, `npm run typecheck`, and `npm test` (or the documented `npm run test`). Fix all failures.
3. Deploy to non-production Atlas/Render services and verify registration, onboarding, lesson progress/XP, quiz scoring, friendship/group access, chat/moderation, tournament scoring, and admin permissions with separate accounts.
4. Test PWA installation and offline behavior on current Chrome/Android and Safari/iOS devices.
5. Configure automated backups and test restore; add error monitoring and a scheduled weekly reset; only then re-assess production readiness.
