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

## Note on this repository

The parent checkout previously contained the separate **DevHunter** application. Nexora lives in `nexora/` as an independent monorepo so existing code is preserved.
