# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 1. Common commands

All commands run from the repo root unless noted.

| Goal | Command |
|------|---------|
| Install both projects | `npm run install:all` (= `npm --prefix backend install && npm --prefix frontend install`) |
| Start backend (tsx watch, :5000) | `npm run dev:backend` |
| Start frontend (Next.js, :3001) | `npm run dev:frontend` |
| Run migrations | `npm run db:migrate` (`-- down` to rollback one step) |
| Run backend tests | `npm test` (= `npm --prefix backend test`, Vitest) |
| Run a single test file | `npx --prefix backend vitest run tests/<file>.test.ts` |
| Run backend tests in watch mode | `npm --prefix backend run test:watch` |
| Run Playwright e2e | `npm run test:e2e` (from root; starts both servers unless `CI=1`) |
| Build both | `npm run build` |
| Lint frontend | `npm --prefix frontend run lint` |

Test details:
- Backend tests live in `backend/tests/` (`auth.test.ts`, `deck-card.test.ts`, `shared-schemas.test.ts`). They run against a real Postgres DB from `TEST_DATABASE_URL`; a global setup recreates the schema each run. `fileParallelism: false` (shared DB). Never point `TEST_DATABASE_URL` at production — each run wipes the schema.
- E2E lives in `frontend/e2e/auth-deck-study.spec.ts` (signup → deck → card → study → "Session Complete!"). Install Chromium once with `cd frontend && npm run test:e2e:install`.
- `TEST_DEBUG=1 npm test` enables backend debug logging.

## 2. Shared schemas (single source of truth)

`shared/schemas.ts` is the only source of truth for Zod request/response schemas. It is copied to:
- `backend/shared/schemas.ts`
- `frontend/lib/shared/schemas.ts`

via `npm run sync:shared`. `backend/tests/shared-schemas.test.ts` fails if a copy drifts. **Rule:** after editing `shared/schemas.ts`, run `npm run sync:shared` then `npm run check:shared`. Do not edit the copies directly — they are auto-generated and marked "do not edit".

## 3. Architecture (big picture)

The app is two independently deployed projects: backend (Express 5, Render, :5000) and frontend (Next.js 16 App Router, Vercel, :3001). They talk over HTTP with cookie-based auth.

**Backend** (`backend/`):
- `backend/src/app.ts` — `createApp()` builds the Express app (CORS, cookie parsing, `originGuard`, global rate limiter, pino request logging with `x-request-id`, central JSON error handler). Routes mount under `/api/{auth,users,decks,cards,ai,sessions}` plus `/api/health`.
- `backend/src/index.ts` — `listen` + graceful shutdown; used by `npm start` / `npm run dev` (tsx watch).
- `backend/config.ts` — env parsing (`config` + `assertAuthConfig`). Boot fails in production if `JWT_SECRET` is missing/< 16 chars; dev only warns.
- `backend/auth/` — JWT sign/verify, httpOnly cookies (`fl_access`, `fl_refresh`, `fl_session`).
- `backend/controllers/` — one controller per domain (auth, card, deck, session, ai, user).
- `backend/db/` — `db` (pg pool), `queries.ts` (all SQL; logs + re-throws raw pg errors, never wraps), `refresh-tokens.ts`.
- `backend/migrations/` — node-pg-migrate files; schema also in `backend/db/schema.sql`.

**Frontend** (`frontend/`):
- `frontend/app/` — Next.js App Router pages (`page.tsx` = dashboard, `decks/`, `study/`, `login/`, `register/`, `settings/`, …). `frontend/app/layout.tsx` is the root layout.
- `frontend/lib/api-client.ts` — axios instance with `withCredentials: true` and a **single-flight refresh interceptor**: on 401 it calls `POST /api/auth/refresh` once, retries the original request, and dispatches `flashlearn:session-expired` on failure. Never reads tokens in JS.
- `frontend/services/` — thin service layer (`aiService`, `authService`, `cardService`, `deckService`, `sessionService`, `userService`) calling `apiClient`.
- `frontend/hooks/` — React hooks (`useDecks`, `useCards`, `useUser`, `useCreateCard`, …) wrapping the services.
- `frontend/components/` — UI (`ui/` is shadcn) + feature components (`DeckCard`, `StudyCard`, `AddCardDialog`, …).
- `frontend/context/auth-context.tsx` — auth state (cookie-driven; no localStorage tokens).
- `frontend/lib/shared/schemas.ts` — the synced Zod copy used for client-side validation.
- `frontend/proxy.ts` — middleware that blocks routes when not signed in.

**Auth flow** (read end-to-end before touching anything auth-related):
1. `POST /api/auth/signup` or `signin` sets 3 httpOnly cookies: `fl_access` (JWT, 15 min, `path=/`), `fl_refresh` (opaque, `path=/api/auth`), `fl_session` (hint flag, `path=/`).
2. Every API request uses `withCredentials: true`; JS never touches tokens.
3. On 401, `api-client.ts` does exactly one single-flight refresh and replays the request.
4. Refresh tokens rotate on use; reuse of a revoked token revokes the whole "family" (theft detection).
5. `originGuard` rejects `POST/PUT/PATCH/DELETE` with an `Origin` outside `CORS_ORIGINS`. Cross-site (Vercel→Render) requires `COOKIE_SAMESITE=none`, `COOKIE_SECURE=true`, and `CORS_ORIGINS` matching the frontend origin; localhost dev uses lax.

**Database / SM-2**:
- Cards store `interval_days`, `ease_factor`, `repetitions`, `next_review`. New cards are due immediately (`next_review = now`).
- All date math uses the database clock (`CURRENT_TIMESTAMP`) to avoid dev/server timezone drift.
- Review uses exact SM-2 (`hard`=2, `medium`=4, `easy`=5 quality; `EF' = EF + (0.1 - (5-q)(0.08 + (5-q)*0.02))`, min 1.3; `q<3` relearns; `n=1`→1 day, `n=2`→6 days, else `round(prevInterval * oldEF)`).

**Supabase**: Postgres is reached via the pooler host (`aws-1-....pooler.supabase.com:5432`), never the direct host (IPv6-only, causes `ENOTFOUND`). Supabase Storage is only used for avatar uploads (`SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY`).

## 4. Cursor rules

`.cursor/plans/frontend_performance_optimization_f3486660.plan.md` is a pending (not yet implemented) plan to add TanStack Query caching, optimistic study actions, and code splitting. Do not treat it as done work — check its `status` fields before assuming any of it exists.

## 5. Demo / interview

`DEMO_INSTRUCTIONS.md` and `README_DEMO.md` describe starting the demo. Use `.\scripts\start-demo.ps1` (recommended) or `start-demo.bat`; they install deps if missing and open two windows (backend :5000, frontend :3001). `scripts/test-demo.ps1` / `stop-demo.*.*` also exist. Health check: `GET http://localhost:5000/api/health`.

## 6. Environment files

- `backend/.env` (from `backend/.env.example`) — `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGINS`, `OPENROUTER_API_KEY`, `TEST_DATABASE_URL`, etc. Ignored by git; never commit real values.
- `frontend/.env.local` — `NEXT_PUBLIC_API_URL=http://localhost:5000`.

Skipped: I did not enumerate every component, hook, route, or test case — those are discoverable from the directory listings. I also did not verify the `.env` files' contents or whether dependencies are currently installed.