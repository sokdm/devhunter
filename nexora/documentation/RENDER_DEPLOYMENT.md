# Hosting Nexora on Render — full guide

This guide takes Nexora from GitHub to live on Render with **three
separate web services** (API, student site, admin console) backed by
**MongoDB Atlas**. No Blueprint is used — every service is created
manually from the Render dashboard.

The project is a Node/npm-workspaces monorepo in the **`nexora/`**
subfolder of `sokdm/devhunter`. Every service below uses **Root
Directory: `nexora`**.

---

## 0. What you need first

- A GitHub account with `sokdm/devhunter` pushed (this branch).
- A Render account at [dashboard.render.com](https://dashboard.render.com)
  (sign in with GitHub).
- A MongoDB Atlas account at [cloud.mongodb.com](https://cloud.mongodb.com)
  (free M0 cluster is enough for testing).
- An SMTP provider for email (Gmail App Password, SendGrid, Brevo, or
  Mailtrap for testing). Email powers account verification and the
  6-digit password-reset codes.
- An OpenRouter API key **only if** you want the AI Tutor and AI quiz
  generation — see §7. Everything else works without it.

## 1. Set up MongoDB Atlas

1. Atlas → **Create a free M0 cluster** (name it e.g. `nexora`).
2. **Database Access → Add new user** — username + strong password,
   privilege: **Read and write to database user** on a `nexora` database.
   Save the password; you need it in step 3.
3. **Connect → Drivers → Node.js** — copy the connection string, e.g.
   `mongodb+srv://nexora-user:<password>@cluster0.xxxxx.mongodb.net/`
   → replace `<password>` and use the database name `nexora`:
   `mongodb+srv://nexora-user:<password>@cluster0.xxxxx.mongodb.net/nexora?retryWrites=true&w=majority`.
   This is your `MONGODB_URI`.
4. **Network Access → Add IP Address → Allow Access from Anywhere
   (`0.0.0.0/0`)**. Render instances use dynamic outbound IPs.
   (On a paid plan you can later restrict this with Render's static
   outbound IP.)

## 2. Create the API service (`nexora-api`) — do this first

The frontends need the API's URL, so create the API first.

1. Render → **New → Web Service** → **Build and deploy from a Git
   repository** → select `sokdm/devhunter` → **Connect**.
2. Fill in:
   - **Name:** `nexora-api`
   - **Root Directory:** `nexora` (required: this directory contains the workspace `package.json` and `package-lock.json`; do not leave it blank)
   - **Runtime:** Node
   - **Branch:** `main`
   - **Build Command:**
     `npm ci --include=dev && npm run build -w @nexora/shared && npm run build -w @nexora/api`
   - **Start Command:** `npm run start -w @nexora/api`
   - **Plan:** Starter (Free works for testing but sleeps after 15 idle
     minutes; Starter stays always-on).
   - **Health Check Path:** `/api/v1/health`
3. Add these **Environment Variables** (Environment tab → Add):

   | Variable | Value |
   |---|---|
   | `MONGODB_URI` | Your Atlas string from §1 |
   | `ALLOWED_ORIGINS` | `https://nexora-web.onrender.com,https://nexora-admin.onrender.com` — use the real URLs of your two frontend services (see §3). If omitted, the API allows only `APP_URL` (student site), and admin browser requests will be blocked. |
   | `APP_URL` | `https://nexora-web.onrender.com` (student site URL; enter the complete `https://` URL only, with no quotes, label, or trailing path) |
   | `JWT_ACCESS_SECRET` | Long random string, 32+ characters |
   | `JWT_REFRESH_SECRET` | A different long random string, 32+ characters |
   | `SMTP_HOST` | e.g. `smtp.gmail.com` / `smtp.sendgrid.net` |
   | `SMTP_PORT` | `587` |
   | `SMTP_SECURE` | `false` |
   | `SMTP_USER` | Your SMTP username |
   | `SMTP_PASS` | Your SMTP password / app password |
   | `EMAIL_FROM_NAME` | `Nexora` |
   | `EMAIL_FROM_ADDRESS` | Sender address matching your provider (e.g. `no-reply@your-domain.com`) — Gmail rejects a From address it does not own |
   | `OPENROUTER_API_KEY` | The AI key — tutor chat, lessons, **Tessa's voice** and transcription |
   | `OPENROUTER_TTS_MODEL` | Optional — default `elevenlabs/eleven-v3` (spoken through OpenRouter) |
   | `OPENROUTER_TTS_VOICE` | Optional — default `Rachel` |
   | `ELEVENLABS_API_KEY` | Optional — only a fallback if OpenRouter speech fails |
   | `ELEVENLABS_VOICE_ID` | Optional — default `21m00Tcm4TlvDq8ikWAM` |
   | `ELEVENLABS_MODEL` | Optional — default `eleven_turbo_v2_5` |
   | `GEMINI_API_KEY` | Optional — only a direct-Google fallback; every Gemini model is already reachable through `OPENROUTER_API_KEY` |
   | `GEMINI_MODEL` | Optional — default `gemini-2.5-flash` |
   | `GEMINI_IMAGE_MODEL` | Optional — default `google/gemini-2.5-flash-image` (drawn through OpenRouter; an empty string disables generated pictures) |
   | `TUTOR_IMAGE_GENERATION` | Optional — `paid` (default), `all`, or `off` |
   | `QUIZ_AI_MODEL` | Optional — model that writes quiz questions, default `google/gemini-2.5-flash-lite` |
   | `QUIZ_VERIFIER_MODEL` | Optional — second pass that verifies answers and explanations |
   | `QUIZ_BANK_MIN_QUALITY` | Optional — minimum deterministic quality score to serve a question (default `80`) |
   | `QUIZ_GENERATION_BATCH` | Optional — hard ceiling on questions written per request (default `15`) |
   | `OPENAI_API_KEY` | Optional — third AI provider |
   | `CLOUDINARY_CLOUD_NAME` | Optional — enables profile/group photo uploads |
   | `CLOUDINARY_API_KEY` | Optional — with the two other Cloudinary values |
   | `CLOUDINARY_API_SECRET` | Optional — uploads stay disabled (503) until all three are set |
   | `OPENROUTER_MODEL` | Optional — default `google/gemini-2.5-flash` |
   | `SEED_ADMIN_EMAIL` | One-time only: your admin email (§4) |
   | `SEED_ADMIN_PASSWORD` | One-time only: 12+ characters |

4. **Create Web Service**. The first build takes ~2–4 minutes.
5. Note the API URL: `https://nexora-api.onrender.com` (Render assigns
   it; use whatever name you chose).

## 3. Create the two frontend services

Repeat for both — they differ only in name and build command.

### Student site (`nexora-web`)

- **Name:** `nexora-web` · **Root Directory:** `nexora` (required; contains `package-lock.json`) · **Branch:** `main`
- **Build Command:**
  `npm ci --include=dev && npm run build -w @nexora/shared && npm run build -w @nexora/web`
- **Start Command:** `npm run start -w @nexora/web`
- **Environment Variables:**
  - `API_URL` = `https://nexora-api.onrender.com` (your API URL; `/api/v1`
    is appended automatically and is safe to include)
  - `NEXT_PUBLIC_APP_URL` = `https://nexora-web.onrender.com`
  - `NEXT_PUBLIC_SOCKET_URL` (optional) = your API URL, for community chat
    and live battles. Omit it when realtime is not used.

The student site proxies every API call through its own origin. The browser
requests `/api/v1/...` on the web domain, and the Next.js route handler
`apps/web/src/app/api/v1/[...path]/route.ts` forwards it to `API_URL`. Nothing
about the API is baked into the JavaScript bundle, and sessions survive because
the API's cookies are relayed to the web origin.

### Admin console (`nexora-admin`)

- **Name:** `nexora-admin` · **Root Directory:** `nexora` (required; contains `package-lock.json`) · **Branch:** `main`
- **Build Command:**
  `npm ci --include=dev && npm run build -w @nexora/shared && npm run build -w @nexora/admin`
- **Start Command:** `npm run start -w @nexora/admin`
- **Environment Variable:** `NEXT_PUBLIC_API_URL` =
  `https://nexora-api.onrender.com/api/v1`

⚠️ `API_URL` on the student site is read **at request time**, so changing it
only needs a restart — no rebuild. `NEXT_PUBLIC_*` values (and the admin
console's `NEXT_PUBLIC_API_URL`) are still baked in at build time: change them
and use **Manual Deploy**.

Never put `API_URL` on the student site as `NEXT_PUBLIC_API_URL`: the browser
would then call the API origin directly, which is what broke sessions and the
AI tutor in earlier deployments.

## 4. Seed the database and create the first admin

1. In the API service → **Shell** tab → run:
   ```bash
   npm run seed -w @nexora/api
   ```
   (This needs `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` set in §2.
   Seeding is idempotent: it creates the 12 world-chat channels and the
   first admin account, and is safe to re-run.)
2. Log in at the admin console (`https://nexora-admin.onrender.com/login`)
   with the seed email/password. Students register on the student site.

## 5. Verify everything works

- [ ] `https://nexora-api.onrender.com/api/v1/health` returns `{"success":true,…}`
- [ ] Student site loads at `https://nexora-web.onrender.com` and you can
      register + log in.
- [ ] In the browser's Network tab on the student site every API request is
      same-origin (`/api/v1/...`) — never `localhost:4000` or the API host.
- [ ] `https://nexora-web.onrender.com/api/v1/tutor/plans` returns the four
      plans (this exercises the proxy). A `503 API_NOT_CONFIGURED` means
      `API_URL` is missing on the **web** service.
- [ ] Admin console loads and the seed admin can log in (dashboard shows
      counts).
- [ ] Forgot password → a 6-digit code arrives by email and resets the
      password (confirms SMTP works).
- [ ] Tessa transcribes a spoken question and replies aloud (confirms required `OPENROUTER_API_KEY` and TTS model access).
- [ ] Community, leaderboard, and tournaments pages load.

## 6. Updating the site later

Push to `main` → each service **auto-deploys** on push (Render watches
the branch). Watch the **Logs** tab of each service during the build.
Environment changes need a redeploy — Render prompts you when a
variable changes.

## 7. OpenRouter (AI Tutor + AI quiz generation)

OpenRouter is used **only** for AI features. The rest of the platform
works without it.

1. Get a key at [openrouter.ai → Keys](https://openrouter.ai/keys)
   (free tier is fine for testing).
2. Set **`OPENROUTER_API_KEY` on the `nexora-api` service only** — not on
   the web or admin services.
3. **Any one AI key is enough.** The tutor tries the configured providers in
   order and falls back automatically, so `OPENROUTER_API_KEY`,
   `GEMINI_API_KEY` or `OPENAI_API_KEY` on their own all produce a working
   tutor. Adding a second one only improves resilience.
4. **Voice.** Tessa speaks through OpenRouter's `/audio/speech` endpoint with
   the ElevenLabs `eleven-v3` model and the `Rachel` voice, so
   `OPENROUTER_API_KEY` alone is enough. Set `ELEVENLABS_API_KEY` only if you
   want a direct-key fallback; the device voice is the last resort, so the
   call never goes silent. Speech-to-text uses OpenRouter's
   `elevenlabs/scribe-v2` when available, otherwise Gemini.
5. **Models are plan-governed, not key-governed.** Tutoring is Gemini-first and
   deliberately affordable: Free is assigned Gemini 2.5 Flash Lite and has no
   picker; Go may also pick Gemini 2.5 Flash; Pro and Plus default to Flash and
   can reach Gemini 2.5 Pro. The catalogue lives in
   `packages/shared/src/tutorModels.ts` — the API enforces it, the browser only
   sends a preference.
6. **Visuals do not depend on the model.** Diagrams, charts, KaTeX maths and
   animations are rendered by Nexora from validated JSON blocks, and every plan
   (including Free) receives them. If a model returns prose only, the API makes
   one extra call to add the visual blocks.
7. **Lesson illustrations.** When a lesson asks for a picture, a Gemini image
   model (`GEMINI_IMAGE_MODEL`, default `google/gemini-2.5-flash-image`) draws
   it through **OpenRouter's chat-completions endpoint** (`modalities:
   ["image","text"]`), so `OPENROUTER_API_KEY` alone covers chat, voice, quiz
   generation *and* pictures — `GEMINI_API_KEY` is no longer required. A direct
   Gemini key, if present, is only tried when OpenRouter returns no image. The
   API then stores the picture on Cloudinary, because the lesson format forbids a
   model from inventing an image URL. One picture per lesson. `TUTOR_IMAGE_GENERATION`
   decides who gets them: `paid` (default — Go and above), `all`, or `off`.
   No image key at all, no Cloudinary account or a refused prompt all leave the
   lesson on its built-in diagram, so an illustration can never fail a lesson.
8. **Quiz lab.** Students build quizzes on demand (class/level, subject, topic,
   difficulty, formats, count, timed or not). The API answers from the approved
   question bank first; only the shortfall is written by `QUIZ_AI_MODEL`, then a
   second pass (`QUIZ_VERIFIER_MODEL`) checks the answer, the single-correct
   option, the explanation and the distractors before the question is published.
   Anything that fails is stored as a draft for the admin quality queue and is
   never shown to a student. Questions are deduplicated by a fingerprint unique
   index, so the same question is never paid for twice, and generation per
   student per day is capped by plan (Free 3, Go 12, Pro 30, Plus 80).
9. `AI_DAILY_LIMIT` caps the Free tier's tutor messages per day (default `20`).
   The API refuses to start in production with no AI key at all.

## 8. Troubleshooting

| Symptom | Likely cause / fix |
|---|---|
| Build fails with `TS7016: Could not find a declaration file for module 'express'` (and a wall of `TS7006: Parameter 'req' implicitly has an 'any' type`) | devDependencies were not installed. `NODE_ENV=production` makes npm skip them, but `typescript`, `@types/*`, `tailwindcss` and `postcss` live there. The repo's `.npmrc` sets `include=dev`; also use `npm ci --include=dev` in the build command and redeploy with **Clear build cache**. |
| `npm ci` says no package-lock.json | Set the Render service **Root Directory** to `nexora` (not blank and not `nexora/apps/web` or `nexora/apps/admin`). The committed lockfile is at `nexora/package-lock.json`. Save the setting and redeploy. |
| API startup says `APP_URL: Invalid url` | In the API service Environment tab, set `APP_URL` to the complete public student URL such as `https://nexora-web.onrender.com`. Do not enter `nexora-web.onrender.com`, `$APP_URL`, quotes, or `/verify-email`. |
| API startup says `ALLOWED_ORIGINS` is missing | The API now starts with `APP_URL` as its sole allowed browser origin. To enable both frontends, add both full HTTPS origins to `ALLOWED_ORIGINS`, separated by a comma, with no quotes or trailing slashes. |
| API build fails: `Cannot find module '@nexora/shared'` | Build command missing the shared build. Use the exact command from §2. |
| API crashes on start: `MONGODB_URI must be a MongoDB connection string` | `MONGODB_URI` missing or set on the wrong service (it belongs on the API only). |
| API crashes: `JWT_… must be a strong unique secret` | Secrets too short (< 32 chars) or still containing `dev-only`. |
| Student site says "Nexora can't reach its API right now" / "not connected to its API" | `API_URL` is missing or wrong on the **web** service. Set it to the API's public URL (no `/api/v1` needed) and restart. The banner names the exact problem. |
| Student site shows "Sign in to use the AI tutor" while you are logged in | The browser has no session for the web origin: log in again on `https://nexora-web.onrender.com` (cookies do not transfer between domains). |
| Admin console says "API unavailable" | The admin console still uses `NEXT_PUBLIC_API_URL`, which is baked in at build time — fix the variable and **Manual Deploy**. |
| Logged-in pages bounce to `/login` | `ALLOWED_ORIGINS` doesn't include the frontend URL (copy it exactly, no trailing slash). |
| No verification / reset emails | SMTP variables missing or wrong. Check the API Logs for `SMTP not configured — email not sent`. Use an App Password for Gmail, not the account password. |
| "Image uploads are not configured yet" on the profile page | Add `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` to the **API** service and restart. Until then the profile page keeps accepting an image link. |
| Profile photo upload fails with "The image service rejected that upload" | Cloudinary API key/secret pair is wrong, or the Cloudinary account is restricted. The message after the colon is Cloudinary's own reason. |
| AI Tutor or Tessa says "not ready on the server" | `OPENROUTER_API_KEY` is missing from the API service, or OpenRouter rejected it. Check the API logs; the student-facing banner only appears when the API answers with an empty model list. |
| Everything is slow on the first request | Free-tier services spin down after 15 min idle. Use Starter for a real launch. |
| Battles / matchmaking misbehave after scaling | Socket.IO state is in-memory — run **exactly one instance** of `nexora-api` until a Redis adapter is added. |

## 9. Notes and honest limitations

- **One API instance** (see above).
- **Weekly reset** is triggered by an administrator
  (`POST /admin/competitions/weekly/finalize`) — no cron is wired in yet.
  Schedule it externally (Render Cron Job) or use the manual control on
  the admin Competitions page.
- **Browser push** delivers in-app notifications always; Web Push only
  fires once `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` are set.
- Local development still uses `infrastructure/docker-compose.yml`
  (MongoDB 7 + Redis 7) — production always uses Atlas.
- Locally, `npm run start -w @nexora/web` uses `$PORT` (default 3000)
  and the admin default is 3001, so Render's assigned port is honoured.
