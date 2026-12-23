# Deploying Nexora on Render (manual web services — no Blueprint)

Nexora is a Node/npm-workspaces monorepo living in the **`nexora/`**
subfolder of `sokdm/devhunter`. The database is **MongoDB Atlas**.
There is **no `render.yaml` Blueprint** — create each service manually
from the Render dashboard. You need **three web services**:

| Service | What it runs | Build command | Start command |
|---|---|---|---|
| `nexora-api` | Express + Socket.IO API (`@nexora/api`) | `npm ci && npm run build -w @nexora/shared && npm run build -w @nexora/api` | `npm run start -w @nexora/api` |
| `nexora-web` | Next.js student site (`@nexora/web`) | `npm ci && npm run build -w @nexora/shared && npm run build -w @nexora/web` | `npm run start -w @nexora/web` |
| `nexora-admin` | Next.js admin console (`@nexora/admin`) | `npm ci && npm run build -w @nexora/shared && npm run build -w @nexora/admin` | `npm run start -w @nexora/admin` |

Common settings for every service: **Root Directory: `nexora`**
(the code lives in the `nexora/` subfolder), Runtime: **Node**,
Branch: `main`, Plan: Starter (free tier works for testing; Starter
avoids sleeping on the paid plan).

Create the **API first** — you need its URL before creating the
frontends.

## 1. MongoDB Atlas

1. Create an Atlas cluster and a database user with read/write access to a
   `nexora` database.
2. **Network Access → Add IP Address → Allow Access from Anywhere
   (`0.0.0.0/0`)** — Render instances use dynamic outbound IPs. (Tighten later
   with Render's static outbound IP on a paid plan.)
3. Copy the **Connect → Drivers** string, e.g.
   `mongodb+srv://user:pass@cluster0.xxxxx.mongodb.net/nexora?retryWrites=true&w=majority`.
   This becomes `MONGODB_URI` on the API service. No other database variables
   are needed; `REDIS_URL` is optional and unused by the current code paths.

## 2. Create the API service (`nexora-api`)

Render dashboard → **New → Web Service** → pick `sokdm/devhunter` →
set the build/start commands and root directory from the table above →
**Health Check Path: `/api/v1/health`**.

Environment variables (API only):

| Variable | Required | Notes |
|---|---|---|
| `MONGODB_URI` | ✅ | Atlas `mongodb+srv://…` connection string |
| `ALLOWED_ORIGINS` | ✅ | Comma-separated web + admin URLs, e.g. `https://nexora-web.onrender.com,https://nexora-admin.onrender.com` (use your actual service URLs) |
| `APP_URL` | ✅ | `https://nexora-web.onrender.com` (student site URL) |
| `JWT_ACCESS_SECRET` | ✅ | Long random string (32+ chars) — generate one and keep it |
| `JWT_REFRESH_SECRET` | ✅ | Another long random string (32+ chars), different from the access secret |
| `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` | ✅ for email | Nodemailer; powers email verification and the 6-digit password-reset OTP. Use an SMTP provider (e.g. Gmail App Password, SendGrid, Brevo, Mailtrap) |
| `SMTP_PORT` | ✅ | `587` (STARTTLS) or `465` for implicit TLS |
| `SMTP_SECURE` | ✅ | `false` for port 587, `true` for 465 |
| `EMAIL_FROM_NAME` | ✅ | `Nexora` |
| `EMAIL_FROM_ADDRESS` | ✅ | Sender address matching your SMTP provider's verified domain |
| `OPENROUTER_API_KEY` | optional | AI Tutor + AI quiz generation only — see below |
| `OPENROUTER_MODEL` | optional | Default `openai/gpt-4o-mini`; change to any OpenRouter model id |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | optional | Web Push notifications |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | ✅ one-time | First admin account, created by `npm run seed` (12+ chars). Remove afterwards |

## 3. Create the two frontend services

**Student site (`nexora-web`)** and **admin console (`nexora-admin`)**
are separate services. Each: **New → Web Service** → `sokdm/devhunter`
→ root directory `nexora` → build/start commands from the table → one
environment variable:

| Variable | Required | Notes |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | ✅ | `https://nexora-api.onrender.com/api/v1` (your API service URL) |

`NEXT_PUBLIC_API_URL` is baked in at build time — if you change it,
redeploy the frontend. The API binds `0.0.0.0:$PORT`; the Next.js apps
use `next start -p ${PORT:-3000}`, so Render's assigned port is honoured.

## 4. Seed and first admin

```bash
npm run seed -w @nexora/api
```

Run once from a **Render Shell on the API service** (with
`SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` set) or locally against the
Atlas URI. Seeding is idempotent and creates the 12 world-chat channels
plus the first admin account. After seeding, **remove** the two
`SEED_ADMIN_*` variables.

## 5. OpenRouter (AI Tutor + AI quiz generation)

OpenRouter is **only** used for AI features. The rest of the platform
works without it.

- Get a key at **openrouter.ai → Keys** (free tier works for testing;
  `openai/gpt-4o-mini` is cheap and good enough).
- Set **`OPENROUTER_API_KEY`** on the **`nexora-api` service only** —
  not on the web or admin services.
- Optionally set `OPENROUTER_MODEL` to a different model id, and
  `AI_DAILY_LIMIT` (default `20`) to cap AI calls per user per day.
- Without a key, the AI Tutor and "generate quiz with AI" return an
  honest error: *"AI tutoring is not configured yet (OpenRouter API key
  missing)"* — nothing breaks.

## Notes and honest limitations

- **Socket.IO state is in-memory** (battle rooms and matchmaking queues).
  Run exactly **one instance** of `nexora-api` until a Redis adapter is added;
  do not scale horizontally yet.
- **Weekly reset** is triggered by an administrator
  (`POST /admin/competitions/weekly/finalize`) — no cron is wired in yet.
  Schedule it externally (Render Cron Job) or rely on the manual control on
  the admin Competitions page.
- **Browser push** delivers in-app notifications always; Web Push only fires
  once `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` are set.
- Local development still uses `infrastructure/docker-compose.yml`
  (MongoDB 7 + Redis 7) — production always uses Atlas.
