# Nexora Prompt 5 audit and production assessment

Audit date: 2026-12-23  
Scope: source and deployment configuration review of the student web app, admin app, API, shared package, database models, realtime services, AI services, and existing tests. This is a static review; no production credentials or live database were available.

## Executive assessment

Nexora is a substantial TypeScript monorepo with real persistence-oriented implementations for learning, assessment, community, gamification, and administration. It is **not yet verified as production-ready**. Existing status documents report successful historical builds and unit tests, but those claims are not a substitute for rerunning checks on the final commit or for database, provider, browser, and deployment smoke tests.

## Findings before fixes

### Critical: lesson answer keys and progression integrity

- `GET /learning/courses/:id/lessons` and `GET /learning/lessons/:id` returned stored lesson blocks directly. Exercise `correctAnswer` and explanations could therefore be read from public API responses.
- `POST /learning/lessons/:id/complete` accepted an arbitrary lesson id and awarded its configured XP without checking publication or prerequisite completion. A caller could complete locked lessons without opening them.
- Lesson-level exercise attempts are client-side only; they are not independently graded or persisted. Quiz and exam answers are server-graded.

### High: PWA privacy and cache lifecycle

- The service worker cached same-origin GET responses, including authenticated HTML/navigation and API responses. Private account data could persist in the shared browser cache.
- The install prompt was not persisted after dismissal and did not offer iOS-specific installation guidance.

### High: deployment configuration

- API CORS fell back to reflecting any requesting origin with credentials when `ALLOWED_ORIGINS` was empty. Production must require an explicit allowlist.
- Production secrets are checked for placeholder JWT values, but MongoDB host allowlisting, backup/restore, error monitoring, and external cron are operational setup tasks.
- Current repository is a monorepo under `nexora/`; deployment needs three independently configured web services. Socket.IO battle matchmaking uses process memory and currently requires one API instance.

### Medium: functional and operational gaps

- Weekly finalization is an admin-triggered operation, not an automatically scheduled job.
- Web Push requires VAPID keys; AI tutoring and quiz generation require OpenRouter credentials; email requires SMTP; media upload requires Cloudinary. These paths should remain visibly unavailable until configured.
- Admin dashboard has basic database-backed counts, not the requested full operational monitoring for realtime, workers, AI provider, error rates, and audit-event analytics.
- No background worker is currently used. Realtime, presence, and battle queues are process-local, so horizontal API scaling needs a shared adapter/state service.
- No upload endpoint is currently integrated; Cloudinary configuration alone does not constitute a validated upload flow.
- Student age-consent policy, deletion/export lifecycle, and jurisdiction-specific child-privacy review require product/legal decisions and were not evidenced by code review.

### Existing safeguards observed

- Password hashing, short-lived access tokens, rotating hashed refresh tokens, HttpOnly cookies, role/permission checks, Zod validation, global/auth rate limiting, Helmet, database-backed models, server-side quiz/exam scoring, socket JWT authentication and room authorization, reporting/blocking/moderation flows, and notification preference/deduplication support are present.
- There is no direct-message API by design. Existing demo data is explicitly labelled in identified fallback views.

## Changes made for this audit

See the Prompt 5 status report and code changes: lesson answer keys are removed from student lesson responses; lesson completion now validates published state and prerequisite completion and cannot create completion from an unstarted lesson; service worker caching is limited to a small static asset allowlist and public navigation; production CORS requires explicit origins; PWA installation instructions cover iOS and dismissal persists for the browser session.

## Verification limits

This report does not certify live persistence, outbound email, OpenRouter, Cloudinary, Web Push, Socket.IO across multiple instances, browser installation on iOS/Android, or real production backups. Run the root build, typecheck, and API test commands after changes. Then configure a non-production deployment with real service credentials and execute the manual acceptance journeys before opening registration to students.
