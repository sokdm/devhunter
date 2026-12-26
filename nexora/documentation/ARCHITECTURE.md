# Nexora — Architecture (Prompt 1)

## Decision: monorepo inside this repository

This checkout previously contained the separate **DevHunter** application. Nexora is built as a self-contained `nexora/` monorepo inside the same repository so the existing DevHunter code is not destroyed. Nexora has its own `package-lock.json`, workspaces and deployment units.

## Layout

```
nexora/
  apps/web/      Next.js 15 student-facing site + PWA (port 3000)
  apps/api/      Express 4 + TypeScript REST API, Socket.IO handshake (port 4000)
  apps/admin/    Next.js 15 admin console, admin roles only (port 3001)
  packages/shared/ Roles, permissions, Zod validation, catalog, shared types
  infrastructure/ Local Docker Compose (MongoDB + Redis)
  documentation/ Architecture, design system, API, PWA, roadmap, Prompt 1 status
```

## Backend choices (per brief)

- **MongoDB Atlas + Mongoose** (no Supabase). Models: `User`, `Course`, `Lesson`, `Competition` with indexes, references and validation.
- **Auth**: bcrypt passwords, short-lived access JWT + rotating refresh JWTs stored as hashes in `User.refreshTokens`, HttpOnly/SameSite cookies. Email verification and password-reset tokens are opaque, hashed, single-use and expiring.
- **Authorisation**: role → permission map in `@nexora/shared`, enforced by `requirePermission`/`requireRole` in the API. The UI never grants access.
- **API**: versioned under `/api/v1`, consistent `{ success, data }` envelope and `{ success: false, error: { code, message } }` errors, Zod validation, helmet, CORS with credentials, global + auth rate limits, pino logging, pagination helper.
- **Realtime**: Socket.IO is attached to the HTTP server with an authentication-required handshake. Chat/groups are not enabled until moderation ships (later prompts).
- **Interactive learning engine (AILE)**: structured lesson JSON (`packages/shared/src/aile.ts`) rendered by React block components, with server-side quiz marking and plan entitlements (`packages/shared/src/plans.ts`). New models: `TutorLesson`, `TutorLessonAttempt`, `TutorDailyCounter`, `TutorAttachment`. See `AILE.md`.
- **Media / AI / push**: Cloudinary, OpenRouter and Web Push/FCM are configured via environment variables. Services return `503 SERVICE_NOT_CONFIGURED` instead of faking uploads, AI answers or notifications until keys are set. Redis/BullMQ queuing is reserved for later asynchronous work.
- **Flutter readiness**: the API is stateless REST with cookie or `Authorization: Bearer` access tokens, so native clients can use the same endpoints.

## Frontend

- Next.js App Router, TypeScript, Tailwind 3 with a Nexora token palette (brand indigo/violet, amber accent, ink/mist neutrals), Lucide icons, light/dark themes, responsive layouts with a mobile bottom navigation.
- Shared UI primitives in `apps/web/src/components/ui.tsx`: Button, Card, Badge, Avatar, forms, ProgressBar, Modal, Dropdown, EmptyState, ErrorState, Skeleton, SearchBar.
- API client (`lib/api.ts`) uses `credentials: "include"`; no secrets are exposed to the browser (only `NEXT_PUBLIC_*`).

## PWA

Web app manifest, generated logo icons, service worker (`public/sw.js`) with app-shell caching and an `/offline` fallback, install prompt handling, and safe-area-aware mobile navigation. Installing Nexora is a browser/PWA install, not an App Store / Play Store release.
