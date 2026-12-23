# Deploying Nexora on Render with MongoDB Atlas

Nexora is a Node/npm-workspaces monorepo. The production repository
(`sokdm/Nexora-ai-`) holds these files at its root (pushed from the
`nexora/` folder of the development monorepo). The database is
**MongoDB Atlas**; the app is three Render web services defined in
`nexora/render.yaml`:

| Service | App | Health check |
|---|---|---|
| `nexora-api` | Express + Socket.IO API (`@nexora/api`) | `/api/v1/health` |
| `nexora-web` | Next.js student app (`@nexora/web`) | — |
| `nexora-admin` | Next.js admin console (`@nexora/admin`) | — |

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

## 2. Render

1. Render dashboard → **New → Blueprint** → select this repository. Render
   detects `nexora/render.yaml`.
2. Fill the `sync: false` values:
   - `nexora-api`: `MONGODB_URI` (Atlas string), `ALLOWED_ORIGINS`
     (comma-separated web + admin URLs), `APP_URL`, and optionally
     `OPENROUTER_API_KEY`, SMTP settings, VAPID keys. JWT secrets are
     generated automatically by the blueprint.
   - `nexora-web` and `nexora-admin`: `NEXT_PUBLIC_API_URL`
     (`https://<your-api>.onrender.com/api/v1`). This is baked in at build
     time, so redeploy the frontends after changing it.
3. Apply. The API binds `0.0.0.0:$PORT`; the Next.js apps use
   `next start -p ${PORT:-3000}` so Render's assigned port is honoured.

## 3. Seed and first admin

```bash
npm run seed -w @nexora/api
```

Run locally against the Atlas URI (export `MONGODB_URI` first) or once from a
Render Shell on the API service. Seeding is idempotent and creates the 12
world-chat channels. Set `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` in the
API's environment before seeding to create the first admin account.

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
