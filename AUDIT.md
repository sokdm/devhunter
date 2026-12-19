# DevHunter AI project audit

Audit date: 2026-12-19. The repository was inspected before implementation. This audit follows the established project decision to use MongoDB Atlas/Mongoose; the supplied prompt's Supabase/PostgreSQL request conflicts with the user's earlier explicit database change. No Supabase dependencies or migration files are present.

## Initial architecture

- Frontend: static HTML/CSS/browser JavaScript in `public/`; a separate static admin app in `admin/public/`.
- Customer backend: Express in `src/server.js`, modular routes/services/middleware.
- Persistence: MongoDB Atlas through Mongoose; schemas/indexes in `src/models/`.
- Sessions and queues: Redis, Express sessions, BullMQ; worker starts separately through `npm run worker`.
- Integrations: OpenRouter, OpenStreetMap Overpass, HTTP website inspection, Nodemailer SMTP, Gmail API OAuth/sync.
- Deployment: Render Blueprint describes customer web, worker and separate admin web services.
- Tests: Node test runner with unit tests for discovery query building, lead scoring, website inspection helpers, Gmail parsing/encryption/scopes, Google OAuth helpers and unsubscribe signing.

## Requirement-by-requirement status before this implementation

| Area | Status | Audit finding |
|---|---|---|
| MongoDB/Mongoose persistence | COMPLETE | Owner-scoped models and indexes exist. This is the retained database choice, despite the new prompt asking for Supabase. |
| Multi-user accounts | PARTIALLY COMPLETE | User accounts and per-user `ownerId` records exist, but Render explicitly sets `PUBLIC_REGISTRATION_ENABLED=false`. No workspace/membership model exists. |
| Tenant data isolation | PARTIALLY COMPLETE | Most customer model queries filter by `ownerId`; no RLS exists in MongoDB. Queue health returns global queue counts and worker connections to any authenticated user. Worker heartbeat IDs are global infrastructure data. |
| Authentication/login/logout | PARTIALLY COMPLETE | Password login and Google OIDC exist; session storage is Redis-backed. Password login does not regenerate the session ID, and credential changes do not invalidate existing sessions. |
| Registration | BROKEN for public SaaS | Application default and Render Blueprint disable registration, contrary to this prompt's requested public customer registration. |
| Forgot/reset password | PARTIALLY COMPLETE | Token-based reset exists and SMTP is used; reset delivery depends on SMTP. Reset does not revoke existing sessions. |
| Email verification | NOT IMPLEMENTED | No verification token, route, delivery or verified-account gate. |
| Authorization/IDOR | PARTIALLY COMPLETE | Customer routes generally apply owner filters. Lead assignment checks that a target user exists globally, not that they are authorized in the tenant. |
| Dashboard and workspace modules | PARTIALLY COMPLETE | Data-backed dashboard and APIs exist. Campaigns are organizational records, not an automated outreach scheduler. Some UI functions remain limited. |
| Gmail OAuth and sync | NEEDS VERIFICATION | OAuth/token encryption/history sync/refresh code and mocked unit tests exist. Real Google OAuth, Pub/Sub and mailbox actions require credentials and live verification. |
| OpenRouter | PARTIALLY COMPLETE | Server-side generation exists. No user-specific model policy, usage ledger or plan-based limits. |
| Redis/BullMQ workers | PARTIALLY COMPLETE | Separate worker, retries, persistent tasks and heartbeats exist. Queue metrics exposed to customer tenants are global; Render worker `SESSION_SECRET` is independently generated. |
| Subscription/billing | NOT IMPLEMENTED | No plans, subscriptions, payment records, usage tracking, feature gates, billing provider, or admin plan management. No payment provider is configured, so payment activation cannot be truthfully implemented/tested. |
| Separate Super Admin | PARTIALLY COMPLETE | Separate Render service and login exist; console is read-only. Operational access is separated, but plan/pricing/configuration management is absent. |
| Database schema/migrations | PARTIALLY COMPLETE | Mongoose models and indexes exist. There are no versioned SQL migrations or database-level RLS policies; no destructive migration is planned. |
| Configuration/security | PARTIALLY COMPLETE | Zod environment parsing, Helmet, rate limiting, origin allowlist, Redis sessions and error handling exist. Registration setting, session fixation, cross-tenant assignment, public error disclosure and queue metadata require fixes. |
| Render deployment | NEEDS VERIFICATION | Blueprint has web/worker/admin service definitions. Live service health, environment values, Google callbacks and end-to-end deployment cannot be verified from this workspace. |
| Automated tests | PARTIALLY COMPLETE | Existing 12 unit tests pass, but there are no database-backed auth, tenant isolation, route authorization, worker integration, billing or live-provider tests. |
| Production readiness | NOT READY | Billing, email verification, public registration configuration, live integration testing and workspace isolation verification are incomplete. |

## Implementation plan

1. Keep Atlas/Mongoose and record the audit above before implementation.
2. Enable configurable public registration by default in local configuration and Render, preserving an administrator kill switch.
3. Regenerate session IDs on password login; harden password reset/session invalidation and tenant assignment.
4. Stop exposing global BullMQ worker/queue details to customer workspaces; expose only that tenant's persisted task counts and a coarse service-ready state.
5. Add Mongoose subscription-plan, subscription, payment-record and usage-record schemas plus owner-scoped read APIs and admin plan configuration foundation. Do not activate/fabricate payments without a provider.
6. Add tests for configuration, session/authorization helper behavior, tenant-safe task health and subscription/usage primitives. Clearly mark database/Google/provider integration tests as needing external services.
7. Update README and deployment environment documentation, run all tests/syntax checks, then report the gaps that still require external decisions/credentials.

## Improvements implemented after the initial audit

- Registration is now enabled by default in local configuration, `.env.example`, and the Render Blueprint. An administrator can set an explicit persisted registration override in the separate Super Admin service; password and Google registration both honor that value. Existing Render environment values can still override the Blueprint until changed, and a persisted admin setting takes precedence over the environment setting.
- Password login and registration now regenerate the session ID before creating the authenticated session. Google login also regenerates the session before attaching its verified user.
- Lead assignment can no longer point at an arbitrary account outside its owner scope. Until team memberships exist, assignment is constrained to the current owner.
- Customer dashboard and automation health expose only a coarse worker availability bit and the signed-in owner's persisted task counts, not global queue counts, worker IDs, handler lists, or active connections.
- Added Mongoose schemas for subscription plans, subscriptions, payment records, usage records, and platform settings. The admin plan list seeds a configurable Starter plan at $7/month only when that plan is absent; admins can edit its name, price, interval, limits, features, description, and active state, or create additional plans.
- Added separate admin routes for registration control, plan management, customer subscription/payment views, and aggregate usage views. Sensitive admin mutations are recorded in the admin audit collection.
- Added owner-scoped `GET /api/billing/current` for a user's subscription, recorded usage, and payment records. It explicitly reports that billing is disabled until a payment provider is configured.
- Added a public auth configuration endpoint for registration availability and corrected the README and environment example to match the current registration default.

## Final status after implementation

| Requirement area | Final status | Evidence / remaining work |
|---|---|---|
| Existing architecture and database choice | COMPLETE (for the established Atlas decision) | Full repository file inventory and relevant routes/services/models/deployment/docs inspected. MongoDB Atlas/Mongoose remains the selected store due the user's earlier explicit change; Supabase requirements in this newly supplied prompt are intentionally not applied. |
| Multi-user accounts and registration | PARTIALLY COMPLETE | User accounts, owner-scoped records, session regeneration, password/Google login, and configurable public registration exist. Email verification is missing; registration defaults true in code/Blueprint but current Render values must be checked after deployment. |
| Individual workspace records and team memberships | PARTIALLY COMPLETE | Current product uses per-user ownership as a private workspace. There are no first-class Workspace or Membership records, invitations, or shared team authorization. |
| Tenant isolation | PARTIALLY COMPLETE | Existing customer queries are mostly owner-filtered; lead cross-user assignment is rejected, and worker health exposure is coarsened. No MongoDB row-level security exists. Actual two-user database/IDOR integration tests were not possible because no `MONGODB_URI` or `.env` is available here. |
| Separate Super Admin app | PARTIALLY COMPLETE | Dedicated service, login/session, origin restriction, audit trail, registration controls and plan configuration exist. No customer impersonation or administrative account suspension/role workflows. |
| Subscription, plans, billing and usage | PARTIALLY COMPLETE | Plan/subscription/payment/usage schemas, plan admin APIs/UI, $7 starter default, admin audit, and owner-scoped billing summary exist. There is no payment provider, checkout, signed webhook verification, activation/cancellation workflow, invoicing, feature gate, or usage emission/quota enforcement. |
| Authentication, email verification and account security | PARTIALLY COMPLETE | Password hashing, login/register, logout/reset, Google identity OAuth, server-side sessions, and session regeneration exist. Email verification and session revocation after password reset are missing. Google sign-in uses an administrator override for registration state. |
| Customer features and integrations | PARTIALLY COMPLETE / NEEDS VERIFICATION | Discovery, leads, research, AI, contacts, email, campaigns, inbox, analytics, activity, notifications, settings, Gmail and SMTP modules exist. Gmail/Google/OpenRouter and live data behavior require real credentials and external verification; this workspace has no MongoDB URI. |
| Workers and tenant automation | PARTIALLY COMPLETE | Separate BullMQ worker, persisted tasks, retries/handlers and owner in task payloads exist; dashboard no longer exposes global worker metadata. End-to-end Redis/worker isolation testing was unavailable. |
| Database models and migrations | PARTIALLY COMPLETE | Mongoose schemas/indexes/relationships exist including billing models. No SQL migration or RLS policy applies under Atlas. No data migration was run or production data deleted. |
| Render deployment | NEEDS VERIFICATION | Blueprint now defaults public registration to true and defines separate web/worker/admin services. Current deployed environment variables, health, sessions, MongoDB connectivity and actual service startup cannot be checked from this environment. |
| Testing | PARTIALLY COMPLETE | `npm test`: 12 passed, 0 failed. `node --check` passed for all JS under src/public/admin/tests. `git diff --check` passed. No live DB, Redis, Google/Gmail or two-account isolation test was run. |
| Production readiness | NOT READY | Missing email verification, workspace membership, payment verification/checkout, feature gates, enforced usage limits, live provider/database tests, and verified Render configuration are production blockers. |

## Final implementation plan status

Steps 1-5 of the plan were implemented to the degree possible without external credentials: retain Atlas; make registration configurable and default-open; enforce session regeneration and tenant-safe assignment; limit global worker-health disclosure; add billing/admin foundations. Step 6 is partially complete: the existing suite and syntax checks pass, but no DB-backed integration fixture is present. Documentation was updated. Outstanding implementation is listed above rather than represented as complete.
