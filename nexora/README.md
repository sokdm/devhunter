# Nexora

A global learning, education, competition and student community platform — Prompt 1 foundation.

## Quick start

Requirements: Node.js 20+ and MongoDB (Atlas, or local Docker).

```sh
cd nexora
npm install
cp .env.example apps/api/.env       # set MONGODB_URI + strong JWT secrets
cp apps/web/.env.example apps/web/.env.local
cp apps/admin/.env.example apps/admin/.env.local

docker compose -f infrastructure/docker-compose.yml up -d   # optional local MongoDB + Redis

npm run seed -w @nexora/api          # catalog (+ optional admin via SEED_ADMIN_*)
npm run dev                          # API :4000
npm run dev:web                      # Web :3000
npm run dev:admin                    # Admin :3001
```

## Verify

```sh
npm run build      # shared → api → web → admin
npm run typecheck  # all workspaces
npm run test       # API unit tests (permissions, validation, hashing)
```

## Structure

See `documentation/ARCHITECTURE.md` · `documentation/DESIGN_SYSTEM.md` · `documentation/API.md` · `documentation/PWA.md` · `documentation/PROMPT_1_STATUS.md`

## Deploying on Render

Three services: `nexora-api` (Node web service), the student web app and the admin
console (both Next.js web services — not static sites, because both use route
handlers and middleware).

| Service | Required environment |
| --- | --- |
| API | `MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CLOUDINARY_*`, `OPENROUTER_API_KEY` (optional), `ADMIN_EMAIL`, `ADMIN_PASSWORD` |
| Web | `API_URL` (the API root, e.g. `https://nexora-api.onrender.com`) |
| Admin | `API_URL` (same value) |

`ADMIN_EMAIL` / `ADMIN_PASSWORD` are read on every boot: the account is created or
repaired (role, verification, password, MFA cleared) so it can always sign in.

### "Admin login returns 404"

The admin console calls its **own origin** at `/api/v1/*` and proxies to `API_URL`
from the server environment at request time. A 404 therefore means one of:

1. `API_URL` is unset or points at the wrong host on the admin service — set it to
   the API root **without** `/api/v1` (the proxy adds it) and restart. No rebuild needed.
2. The admin service is deployed as a static site, so no proxy route exists — redeploy
   it as a Node web service (`npm run build -w @nexora/admin`, `npm run start -w @nexora/admin`).
3. You are on an old deployment that baked `NEXT_PUBLIC_API_URL` at build time —
   redeploy the admin service once after pulling the current `main`.

The login screen has a **Check API** button that calls `/api/v1/health` through the
proxy and reports exactly which of these it is.

## Note on this repository

The parent checkout previously contained the separate **DevHunter** application. Nexora lives in `nexora/` as an independent monorepo so existing code is preserved.
