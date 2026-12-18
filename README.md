# DevHunter AI

Private, modular client acquisition platform foundation. Current features include a responsive marketing site, Bootstrap styling foundation, branded authentication views, Express API, MongoDB Atlas persistence with Mongoose models, Redis-backed sessions, BullMQ worker scaffold, health checks, and SMTP email sending through Nodemailer. The dashboard UI is a presentation shell; business discovery, research, OpenRouter intelligence, inbox sync, analytics and campaign operations remain future backend integrations. Dashboard data is explicitly shown as unavailable until real API endpoints exist.

## Development plan

1. Inspect the existing project (initial workspace was empty) and establish module layout.
2. Add validated server configuration, logging, error handling, and health checks.
3. Add MongoDB-backed user authentication and ownership-scoped domain models.
4. Add frontend, Redis session and queue scaffolding, deployment template, and setup docs.

## Setup

Requirements: Node.js 20+, MongoDB Atlas, and Redis. Copy `.env.example` to `.env`, set `MONGODB_URI`, a random `SESSION_SECRET` of at least 32 characters, and `REDIS_URL`. For email, set SMTP host, port, user (email address), password (for Gmail use a Google App Password), and sender address in `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `EMAIL_FROM_ADDRESS`.

```sh
npm install
npm run dev
```

In Atlas, create a database user and allow network access from your development machine or deployed service. URL-encode special characters in the URI username and password. `/api/health` reports MongoDB readiness. Public registration is disabled by default; set `PUBLIC_REGISTRATION_ENABLED=true` to enable it. Passwords are hashed with bcrypt.

## Security and integrations

Sessions use Redis and HttpOnly, SameSite=Lax cookies, with Secure cookies in production. Configure a private Redis instance. Never commit `.env` or expose credentials to browser code. Nodemailer remains the fallback SMTP provider. When an owner has connected Gmail, the command centre uses Gmail API for sending and synchronization. Gmail OAuth tokens are encrypted using AES-256-GCM with a 32-byte `GMAIL_TOKEN_ENCRYPTION_KEY`; configure the key as base64 or 64-character hex. No token is sent to the browser.

### Gmail setup

1. Create a Google Cloud project and enable the Gmail API.
2. Configure the OAuth consent screen and add the owner account as a test user while in testing mode.
3. Create an OAuth 2.0 Web application client. Add the exact redirect URI in `GMAIL_REDIRECT_URI` (for local development: `http://localhost:3000/api/email/gmail/callback`; use your deployed HTTPS origin in production).
4. Set `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REDIRECT_URI`, and a random 32-byte encryption key in `.env`/Render. Never commit credentials.
5. Sign into the app and choose **Connect Gmail** in Inbox. Requested scopes are `gmail.modify` and `gmail.send` so the implemented client can read, label, archive/trash and send messages. Google may require OAuth verification before general-user deployment.

Incremental sync uses Gmail `history.list` and stores a `historyId` checkpoint; expired checkpoints fall back to a full deduplicated scan. A BullMQ scheduled sync is the fallback and requires the worker process. Optional push notifications require a Pub/Sub topic granting Gmail publish access, an HTTPS push subscription to `/api/webhooks/gmail/pubsub?token=...`, and `GMAIL_PUBSUB_TOPIC` plus a long random `GMAIL_PUBSUB_VERIFICATION_TOKEN`. The endpoint uses this shared verification token; deploy behind HTTPS and a trusted ingress. Pub/Sub watches are renewed during sync. Without a configured topic, scheduled incremental sync remains active.

Gmail API acceptance is recorded separately from actual delivery; bounce/open metrics are unavailable without additional services. SMTP-only connections cannot read inbox mail. Gmail integration has unit tests for encrypted token storage, message parsing and scopes; real OAuth/API operation requires Google credentials and has not been exercised in this workspace.

## Modules

- `public/`: HTML, CSS, browser JavaScript
- `src/config/`: environment, database, logging
- `src/models/`: Mongoose user and domain models
- `src/middleware/`, `src/routes/`, `src/services/`: API, access guard, auth logic
- `src/workers/`: BullMQ worker process; register handlers before queuing domain work

## Frontend

The public landing page includes product sections and illustrative UI art, which is marked as illustrative. Authentication covers sign-in, registration, password recovery and password reset views. The protected dashboard provides navigation for the planned modules and a dark theme preference. Since domain APIs do not exist yet, dashboard metrics, charts, activities and automation controls are not fabricated; each module shows a not-connected state. Google sign-in is not configured.

## API

- `GET /api/health` — MongoDB readiness
- `POST /api/auth/login`, `/register`, `/logout`, `/forgot-password`, `/reset-password`
- `GET /api/auth/me`
- `GET /api/dashboard` — protected starter route
- `GET /api/providers` — configured discovery/research provider status
- `POST /api/discovery/search`, `POST /api/discovery/queue`
- `GET /api/leads`, `PATCH /api/leads/:id`, `POST /api/leads/:id/score`
- `POST /api/businesses/:id/research`, `POST /api/businesses/:id/ai-research`, `GET /api/research/:businessId`
- `GET /api/tasks`, `GET /api/activity`, `GET /api/automation/health`
- `GET /api/email/status`, `/threads`, `/threads/:id`, `/analytics`
- `GET /api/email/gmail/connect`, `/gmail/callback`; `POST /api/email/gmail/disconnect`, `/gmail/sync`
- `GET /api/email/gmail/messages/:messageId/attachments/:attachmentId`
- `POST /api/email/send`, `/drafts`, `/ai-reply`; `PATCH /api/email/threads/:id`
- `POST /api/webhooks/gmail/pubsub` (optional Pub/Sub push)

Discovery currently uses OpenStreetMap Overpass without API credentials and includes attribution in its results; coverage varies and public endpoint policies must be respected. Set `WEBSITE_RESEARCH_ENABLED=true` only after reviewing outbound network access for your deployment. Website inspection blocks non-public DNS results, pins the validated address for the request, limits redirects, response bytes and time. AI reports require `OPENROUTER_API_KEY` and `OPENROUTER_MODEL`; these are backend-only. No contact verification service is configured, so discovered contact details are treated as unverified. Business size and social profile enrichment are not implemented.

Run `npm test` for unit tests covering scoring, Overpass query construction and website inspection helpers.

## Production architecture and Render

The current repository contains one customer Express application that serves both the landing page and customer API, plus a separate BullMQ worker process. The Render Blueprint therefore creates one customer web service (`devhunter-customer`) and one background worker (`devhunter-worker`) from this repository. A separate static frontend service would duplicate the current app. There is currently **no separate Super Admin frontend, API, authentication, or authorization boundary**. Prompt 5 forbids exposing admin controls through customer auth and says not to add product features yet; do not create or deploy `control.devhunter.ai` / `admin-api.devhunter.ai` until those applications are separately implemented and security-reviewed. No admin route exists in this customer app.

### Deploy the existing customer app and worker

1. Push this repository to the configured GitHub repository when you are ready, then in Render select **New → Blueprint** and choose that repository. Render reads `render.yaml` and proposes the customer web and worker services.
2. Create MongoDB Atlas and Render Key Value/Redis services first. In Atlas create a database user and database; add the Render egress/network access according to your Atlas network policy. For initial setup you may temporarily permit broad access, then replace it with Render's supported static outbound IP configuration if your Render plan supports it.
3. Set the same `MONGODB_URI` and `REDIS_URL` on both Render services. Set `APP_URL` on the customer service to its actual HTTPS URL (later `https://app.devhunter.ai`). Set the corresponding origin in `ALLOWED_ORIGINS` only if the browser frontend is served from a different origin. With the current single customer service, keep this same-origin and leave `ALLOWED_ORIGINS` empty.
4. Add email, OpenRouter and Gmail variables only when configured. Keep `PUBLIC_REGISTRATION_ENABLED=false` until ready to accept public accounts. Website inspection stays disabled by default.
5. After deploy, verify `/api/health` is HTTP 200 and reports both database and Redis `ok: true`. Verify customer login, logout, and one worker job. Render health checks should fail while either required dependency is unhealthy.

The blueprint's `SESSION_SECRET` is generated for the customer service. It is not an admin secret. Do not reuse it in any future admin service. Render's free/starter availability and pricing can change; choose service plans in Render based on expected uptime and usage.

### MongoDB Atlas setup

In Atlas create a project, cluster, database user with least-required read/write permissions for the app database, and network access for the Render service. Choose **Connect → Drivers → Node.js** and copy the URI. Replace username/password/database placeholders and URL-encode special characters in credentials. Store it as `MONGODB_URI` in both Render services, never in frontend code or GitHub. Configure Atlas automated backups/snapshots and test a restore before production data is important. The app uses Mongoose and performs no destructive migration.

### Redis on Render

Create a Render **Key Value** instance (Render's managed Redis-compatible service) in a region close to the web and worker. Copy its **internal connection URL** for both services when available; use the TLS URL if Render provides one for your selected product/region. Set it as `REDIS_URL`. Do not expose Redis publicly or commit the URL. The worker must run continuously for queued discovery/research and scheduled Gmail sync; Redis persistence/HA and availability depend on the service plan selected.

### Google Gmail OAuth configuration

1. Visit [Google Cloud Console](https://console.cloud.google.com/) and create/select a project.
2. Open **APIs & Services → Library**, find **Gmail API**, and enable it.
3. Open **Google Auth Platform** (or **APIs & Services → OAuth consent screen** in the older console). Configure the app name, support email, developer contact, audience and required policy links. While the app is in **Testing**, add your own Google account as a test user. Gmail scopes are sensitive/restricted; Google may require verification and additional compliance/security review before external users can connect.
4. Under **Clients → Create client → Web application**, add an authorized redirect URI exactly equal to `https://app.devhunter.ai/api/email/gmail/callback` after the custom domain is active. For a temporary Render URL, use `https://YOUR-RENDER-SERVICE.onrender.com/api/email/gmail/callback`. For local development use `http://localhost:3000/api/email/gmail/callback`. Redirect URI matching must be exact.
5. Copy the generated OAuth **Client ID** to `GMAIL_CLIENT_ID`, **Client secret** to `GMAIL_CLIENT_SECRET`, and the exact callback URL to `GMAIL_REDIRECT_URI` on both customer and worker services. Never send the secret to browser JavaScript or commit it.
6. Generate a 32-byte token-encryption key locally with Node: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`. Put the output in `GMAIL_TOKEN_ENCRYPTION_KEY` on both services. Store a backup in your password manager. Changing this key without decrypting/re-encrypting stored OAuth tokens will make existing Gmail connections unusable.
7. Deploy, sign into the customer app, open Inbox, and click **Connect Gmail**. The app requests `gmail.modify` and `gmail.send`; it does not request Gmail settings, contacts, or profile scopes. Verify connection and last-sync status in Inbox. A connection is not reported when credentials are absent.

For optional Gmail push notifications, create a Pub/Sub topic in the same Google Cloud project and grant Google's Gmail push service account (`gmail-api-push@system.gserviceaccount.com`) publish permission on the topic. Configure a push subscription to `https://app.devhunter.ai/api/webhooks/gmail/pubsub?token=LONG_RANDOM_SECRET`; set the full topic resource in `GMAIL_PUBSUB_TOPIC` and the same secret in `GMAIL_PUBSUB_VERIFICATION_TOKEN` on the web service. The worker must also receive the topic for watch renewal. Scheduled sync remains the fallback. Pub/Sub delivery should be tested after deployment; the shared token is an additional check and the endpoint must only be served over HTTPS.

### Environment variables for Render

Required for customer and worker: `NODE_ENV=production`, `MONGODB_URI`, `REDIS_URL`. Customer web: generated `SESSION_SECRET`, `SESSION_COOKIE_NAME`, `PORT` supplied by Render, `TRUST_PROXY=true`, `APP_URL`, `PUBLIC_REGISTRATION_ENABLED=false`, optional `ALLOWED_ORIGINS`. Worker: OpenRouter credentials only if AI jobs are enabled. Both services need Gmail client ID/secret, redirect URI and token encryption key for connected Gmail scheduled sync. Gmail Pub/Sub, SMTP and website research are optional. Keep `.env` ignored by Git; configure secrets through Render's environment settings.

### Domains and DNS

Attach `www.devhunter.ai` to the public landing-page deployment only after deciding whether it will be this app or a future marketing service. Attach `app.devhunter.ai` to the current customer Render service and set its custom domain in Render; follow the DNS target and certificate instructions Render provides, then enable HTTPS. If splitting the API later, attach `api.devhunter.ai` to the API service and configure exact CORS origins and secure cookies before changing frontend URLs. `control.devhunter.ai` and `admin-api.devhunter.ai` are not ready because separate admin services do not exist. Do not point them at the customer service.

### Deployment checklist

- [ ] Atlas URI and least-privilege database user configured; backups enabled.
- [ ] Redis service created; internal/TLS URL set on web and worker.
- [ ] Render Blueprint reviewed; customer web and worker have deployed successfully.
- [ ] Production session secret generated; public registration policy decided.
- [ ] `/api/health` reports MongoDB and Redis healthy.
- [ ] Login/logout and worker processing smoke-tested.
- [ ] Google Gmail API, consent screen, test user, OAuth client and exact redirect URI configured if Gmail is needed.
- [ ] Gmail key backed up securely; OAuth connect and sync tested.
- [ ] Custom domain DNS and HTTPS verified.
- [ ] Logs checked for errors; restore procedure documented.
- [ ] Admin platform remains separate and undeployed until independently implemented.

## Troubleshooting

- Health returns 503: check Atlas allowlist/credentials and Redis URL/service state in Render logs.
- OAuth `redirect_uri_mismatch`: make the Google Console URI byte-for-byte identical to `GMAIL_REDIRECT_URI`.
- OAuth returns no refresh token: revoke the app grant in your Google account and reconnect with offline consent.
- Gmail reconnect fails decrypt: restore the original `GMAIL_TOKEN_ENCRYPTION_KEY`; do not rotate it casually.
- Worker is missing jobs: confirm `devhunter-worker` is running with the same Redis and MongoDB URLs as the web service.
- Public page loads but auth returns 503: Redis session storage is unavailable; check Redis health.

## Next stages

Add domain APIs with owner filtering on every query; integrate OpenRouter and safe website research; add inbox synchronization and provider adapters; register concrete BullMQ handlers; and add integration tests and monitoring.
