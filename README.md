# DevHunter AI

Multi-user, modular client acquisition platform. The application includes a responsive marketing site, branded authentication, Google sign-in, MongoDB Atlas persistence, Redis sessions, business discovery via OpenStreetMap Overpass, owner-scoped leads and contacts, website inspection, OpenRouter research and reply assistance, BullMQ jobs, SMTP/Gmail email services, Gmail synchronization, campaigns, workspace analytics, activity, notifications, integrations, account settings and an initial subscription/usage data foundation. Metrics are sourced from stored records; delivery/open/bounce and several business outcomes are explicitly unavailable unless a provider reports them.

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

In Atlas, create a database user and allow network access from your development machine or deployed service. URL-encode special characters in the URI username and password. `/api/health` reports MongoDB readiness. Public registration is enabled by default and can be disabled by setting `PUBLIC_REGISTRATION_ENABLED=false` or through the separate admin registration control. The admin setting stored in MongoDB overrides the environment default. Passwords are hashed with bcrypt.

## Security and integrations

Sessions use Redis and HttpOnly, SameSite=Lax cookies, with Secure cookies in production. Configure a private Redis instance. Never commit `.env` or expose credentials to browser code. Nodemailer remains the fallback SMTP provider. When an owner has connected Gmail, the command centre uses Gmail API for sending and synchronization. Gmail OAuth tokens are encrypted using AES-256-GCM with a 32-byte `GMAIL_TOKEN_ENCRYPTION_KEY`; configure the key as base64 or 64-character hex. No token is sent to the browser.

### Gmail setup

1. Create a Google Cloud project and enable the Gmail API.
2. Configure the OAuth consent screen and add the owner account as a test user while in testing mode.
3. Create an OAuth 2.0 Web application client. Add the exact redirect URI in `GMAIL_REDIRECT_URI` (for local development: `http://localhost:3000/api/email/gmail/callback`; use your deployed HTTPS origin in production).
4. Set `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REDIRECT_URI`, and a random 32-byte encryption key in `.env`/Render. Never commit credentials.
5. Sign into the app and choose **Connect Gmail** in Inbox. Requested scopes are `gmail.modify` and `gmail.send` so the implemented client can read, label, archive/trash and send messages. Google may require OAuth verification before general-user deployment.

Incremental sync uses Gmail `history.list` and stores a `historyId` checkpoint; expired checkpoints fall back to a full deduplicated scan. A BullMQ scheduled sync is the fallback and requires the worker process. Optional push notifications require a Pub/Sub topic granting Gmail publish access, an HTTPS push subscription to `/api/webhooks/gmail/pubsub?token=...`, and `GMAIL_PUBSUB_TOPIC` plus a long random `GMAIL_PUBSUB_VERIFICATION_TOKEN`. The endpoint uses this shared verification token; deploy behind HTTPS and a trusted ingress. Pub/Sub watches are renewed during sync. Without a configured topic, scheduled incremental sync remains active.

Gmail OAuth configuration is checked by the customer web service at `/api/email/status`; it reports the names of missing/invalid settings, never their values. Set `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REDIRECT_URI`, and `GMAIL_TOKEN_ENCRYPTION_KEY` on the **customer web service** (and the OAuth/token settings on the worker for scheduled sync). The token encryption key must decode from base64 or hex to exactly 32 bytes. API responses are marked `no-store` so a cached status cannot keep showing an old provider configuration after a redeploy. After OAuth returns to the app, the frontend restores the authenticated session and opens Inbox.

The customer app also accepts the earlier deployed Gmail redirect path `/api/gmail/callback` for OAuth clients already configured with it. Keep the Render `GMAIL_REDIRECT_URI` and Google Cloud authorized redirect URI identical. To switch to the canonical `/api/email/gmail/callback` path later, update both values together.

Google sign-in is a separate OAuth flow from Gmail mailbox authorization. It can use the same Google OAuth client ID/secret, or its own `GOOGLE_AUTH_CLIENT_ID` and `GOOGLE_AUTH_CLIENT_SECRET`; it requires a second authorized redirect URI and `GOOGLE_AUTH_REDIRECT_URI` (for example `https://YOUR-APP.onrender.com/api/auth/google/callback`). Add both redirect URIs to the Google OAuth client in Google Cloud Console:

- Gmail mailbox connection: `https://YOUR-APP.onrender.com/api/email/gmail/callback` (this exact path matters; `/api/gmail/callback` is incorrect).
- Google sign-in: `https://YOUR-APP.onrender.com/api/auth/google/callback`.

It requests only OpenID Connect `openid`, `email`, and `profile` scopes; the server verifies the token, verified email, audience and nonce. Existing accounts with the same verified email are linked. Creating new accounts through Google follows `PUBLIC_REGISTRATION_ENABLED`. Google sign-in needs a client ID, secret and `GOOGLE_AUTH_REDIRECT_URI`; the `GMAIL_*` redirect and encryption variables are only needed for mailbox access.

Gmail API acceptance is recorded separately from actual delivery; bounce/open metrics are unavailable without additional services. SMTP-only connections cannot read inbox mail. Gmail integration has unit tests for encrypted token storage, message parsing and scopes; real OAuth/API operation requires Google credentials and has not been exercised in this workspace.

## Modules

- `public/`: HTML, CSS, browser JavaScript
- `src/config/`: environment, database, logging
- `src/models/`: Mongoose user and domain models
- `src/middleware/`, `src/routes/`, `src/services/`: API, access guard, auth logic
- `src/workers/`: BullMQ worker process; register handlers before queuing domain work

## Frontend

The public landing page includes product sections and illustrative UI art, which is marked as illustrative. Authentication covers sign-in, registration, password recovery and password reset views. The protected dashboard loads workspace metrics, pipeline counts, activity, integration status and automation health from the API. Campaigns, contacts, analytics, research reports and settings are owner-scoped. Some high-level commercial analytics (delivery, open rate, interest classification, booked meetings and pipeline valuation) are not measured by the current providers and are labeled as unavailable rather than estimated.

## API

- `GET /api/health` — MongoDB readiness
- `POST /api/auth/login`, `/register`, `/logout`, `/forgot-password`, `/reset-password`
- `GET /api/auth/me`
- `GET /api/auth/config` â€” public registration availability
- `GET /api/dashboard` — protected starter route
- `GET /api/providers` — configured discovery/research provider status
- `POST /api/discovery/search`, `POST /api/discovery/queue`
- `GET /api/leads`, `PATCH /api/leads/:id`, `POST /api/leads/:id/score`
- `POST /api/businesses/:id/research`, `POST /api/businesses/:id/ai-research`, `GET /api/research/:businessId`
- `GET /api/tasks`, `GET /api/activity`, `GET /api/automation/health`
- `GET /api/email/status`, `/threads`, `/threads/:id`, `/analytics`
- `GET /api/billing/current` â€” current owner subscription, recorded usage and billing history; no payment checkout is enabled
- `GET /api/email/gmail/connect`, `/gmail/callback`; `POST /api/email/gmail/disconnect`, `/gmail/sync`
- `GET /api/email/gmail/messages/:messageId/attachments/:attachmentId`
- `POST /api/email/send`, `/drafts`, `/ai-reply`; `GET /api/email/threads/:id/ai-response`; `PATCH /api/email/threads/:id`
- `GET/PATCH /api/settings/ai-reply` (`review` or `auto_send`)
- `POST /api/webhooks/gmail/pubsub` (optional Pub/Sub push)

Discovery uses OpenStreetMap's real public listings; its AI chat interprets a user's requested business type, location and result count, then saves only listings returned by the public data source. Search conversations persist per account. AI does not invent business matches. Search uses the configured Overpass service and makes one bounded attempt against a backup public endpoint when the configured endpoint is overloaded or unreachable. Coverage varies by place, and public endpoint policies and attribution must be respected. Set `WEBSITE_RESEARCH_ENABLED=true` only after reviewing outbound network access for your deployment. Website inspection blocks non-public DNS results, pins the validated address for the request, limits redirects, response bytes and time. AI reports require `OPENROUTER_API_KEY` and `OPENROUTER_MODEL`; these are backend-only. No contact verification service is configured, so discovered contact details are treated as unverified. Business size and social profile enrichment are not implemented.

AI replies are stored separately from email drafts. The account setting at **Settings → AI reply sending** defaults to **Review every reply**. For a matched new prospect reply, the background worker prepares an AI response and places it in the Gmail conversation editor for review; sending still requires the user to click **Review & send** and confirm. **Automatically send** is an explicit opt-in. It operates only when Gmail is connected and only for a known contact replying in the exact Gmail thread that contains an earlier message you sent. It uses suppression checks, the daily send cap, idempotency, activity logging and the Gmail sending path. Manually generated replies always remain unsent in the editor. The worker, Redis, OpenRouter and Gmail must be configured for background response generation. `OVERPASS_TIMEOUT_MS` configures each listing endpoint timeout (default 20 seconds, capped at 15 seconds per attempt); discovery makes at most one backup attempt and returns a recoverable error when both public endpoints are slow.

Run `npm test` for unit tests covering scoring, Overpass query construction and fallback, discovery intent validation, website inspection helpers and AI reply defaults/idempotency. When Gmail is connected but has never been synchronized, opening Inbox starts its first sync and reports progress; later syncs can be run from the Inbox button. Prospect replies are matched only to a known contact in the exact Gmail thread containing a prior message sent to that contact.

## Production architecture and Render

The repository contains the customer Express application, a separate BullMQ worker process, and an isolated Super Admin application started by `npm run admin`. The Render Blueprint creates separate `devhunter-customer`, `devhunter-worker`, and `devhunter-admin` services. The admin service has separate credentials, a separate session cookie and Redis key prefix, independent login rate limiting, origin checks, an audit collection, and admin-only APIs. It does not mount or use customer authentication and no admin route is exposed by the customer service. The console manages registration availability and subscription plan names, prices, intervals, limits and features, and provides read-only customer/payment/usage records. There is no payment checkout or verified subscription activation yet.

### Deploy the customer app, worker, and admin console

1. Push this repository to the configured GitHub repository when you are ready, then in Render select **New → Blueprint** and choose that repository. Render reads `render.yaml` and proposes the customer web, worker, and isolated admin services.
2. Create MongoDB Atlas and Render Key Value/Redis services first. In Atlas create a database user and database; add the Render egress/network access according to your Atlas network policy. For initial setup you may temporarily permit broad access, then replace it with Render's supported static outbound IP configuration if your Render plan supports it.
3. Set the same `MONGODB_URI` and `REDIS_URL` on both Render services. Set `APP_URL` on the customer service to its actual HTTPS URL (later `https://app.devhunter.ai`). Set the corresponding origin in `ALLOWED_ORIGINS` only if the browser frontend is served from a different origin. With the current single customer service, keep this same-origin and leave `ALLOWED_ORIGINS` empty.
4. Add email, OpenRouter and Gmail variables only when configured. For sign-in, use `GOOGLE_AUTH_CLIENT_ID`, `GOOGLE_AUTH_CLIENT_SECRET`, and `GOOGLE_AUTH_REDIRECT_URI` (or reuse the Gmail OAuth client credentials). Public registration is enabled by default in the Blueprint; set it false in Render or in the admin console if you want to close sign-ups. Website inspection stays disabled by default.
5. After deploy, verify `/api/health` is HTTP 200 and reports both database and Redis `ok: true`. Verify customer login, logout, and one worker job. Render health checks should fail while either required dependency is unhealthy.

The blueprint generates separate `SESSION_SECRET` and `ADMIN_SESSION_SECRET` values. Set `ADMIN_APP_URL` to the admin service's HTTPS origin, set `ADMIN_EMAIL`, and store a bcrypt hash in `ADMIN_PASSWORD_HASH`. Generate a hash locally with `node -e "require('bcryptjs').hash(process.stdin.isTTY ? 'replace-this-temporary-password' : require('fs').readFileSync(0,'utf8').trim(), 12).then(console.log)"`; use a strong one-time password, then change it before granting anyone access. Never put the plaintext password in Render configuration or GitHub. The admin console is available only on its own service origin, such as `https://control.devhunter.ai`; its session secret must not be reused. Render service pricing and availability can change; select plans for the uptime you need.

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

Customer web needs `NODE_ENV=production`, `MONGODB_URI`, `REDIS_URL`, generated `SESSION_SECRET`, `SESSION_COOKIE_NAME`, `PORT` supplied by Render, `TRUST_PROXY=true`, `APP_URL`, and `PUBLIC_REGISTRATION_ENABLED` (default true); `ALLOWED_ORIGINS` is optional. Worker needs `NODE_ENV`, `MONGODB_URI`, `REDIS_URL`, and `SESSION_SECRET` (same app session secret for unsubscribe URL verification); OpenRouter is needed only for AI jobs. Both web and worker need Gmail client ID/secret, redirect URI and token encryption key for connected Gmail access and scheduled sync. Google sign-in client credentials can be shared with Gmail OAuth or configured separately on the customer web. Gmail Pub/Sub, SMTP and website research are optional. The admin service needs `ADMIN_SESSION_SECRET`, `ADMIN_APP_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH`, `MONGODB_URI`, and `REDIS_URL`. Keep `.env` ignored by Git; configure secrets through Render's environment settings.

### Domains and DNS

Attach `www.devhunter.ai` to the public landing-page deployment only after deciding whether it will be this app or a future marketing service. Attach `app.devhunter.ai` to the current customer Render service. Attach `control.devhunter.ai` only to `devhunter-admin`; never point it at the customer service. The admin frontend and API currently share that isolated admin service origin. If later split into separate services, configure a dedicated allowed origin and keep server-side admin authorization in place.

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
- [ ] Admin service is deployed separately; registration and plan admin screens work against the production database.

## Troubleshooting

- Health returns 503: check Atlas allowlist/credentials and Redis URL/service state in Render logs.
- OAuth `redirect_uri_mismatch`: make the Google Console URI byte-for-byte identical to `GMAIL_REDIRECT_URI`.
- OAuth returns no refresh token: revoke the app grant in your Google account and reconnect with offline consent.
- Gmail reconnect fails decrypt: restore the original `GMAIL_TOKEN_ENCRYPTION_KEY`; do not rotate it casually.
- Worker is missing jobs: confirm `devhunter-worker` is running with the same Redis and MongoDB URLs as the web service.
- Public page loads but auth returns 503: Redis session storage is unavailable; check Redis health.

## Remaining work and limits

The admin console can manage plan metadata and registration availability, but does not include payment checkout, signed payment webhooks, subscription activation/cancellation workflows, invoices or plan-based feature gates. Usage records have schemas and read APIs but are not yet emitted by discovery/AI operations, so quota enforcement is not active. There is no email verification flow or workspace membership/team collaboration yet; current data isolation is per user account. Discovery uses OpenStreetMap and does not provide global completeness, business size, social enrichment, or contact verification. Website analysis is HTTP-based and does not execute JavaScript in a browser. Delivery, bounce, open and meeting outcomes require provider callbacks or integrations and are not inferred. Gmail Pub/Sub and OAuth must be configured and verified in Google Cloud; automated tests mock provider responses. The supplied prompt requested Supabase, but this repository intentionally remains on MongoDB Atlas/Mongoose per the user's earlier database decision. Review privacy, consent, unsubscribe and applicable outreach rules before sending campaigns.
