# CLAUDE.md

This file provides guidance when working in this repository.

## 1. Common commands

All commands run from the repo root unless noted. (Note: Windows PowerShell 5.1 does not support `&&`; chain with `; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE };`.)

| Goal | Command |
|------|---------|
| Install both projects | `npm run install:all` (`npm --prefix backend install && npm --prefix frontend install`) |
| Start backend (tsx watch, :5000) | `npm run dev:backend` |
| Start frontend (Next.js, :3001) | `npm run dev:frontend` |
| Sync & check shared Zod schemas | `npm run sync:shared` / `npm run check:shared` |
| Run DB migrations | `npm run db:migrate` (`npm --prefix backend run migrate:down` to rollback one step) |
| Run backend unit tests (no DB) | `npm --prefix backend run test:unit` (5 files / 28 tests via `vitest.unit.config.mts`) |
| Run backend full integration suite | `npm test` (`npm --prefix backend test`) |
| Run frontend logic tests | `npx --prefix backend tsx frontend/tests/cloze.test.ts` & `study-engine.test.ts` |
| Run Playwright E2E | `npm run test:e2e` (from root; starts both servers unless `CI=1`) |
| Build both | `npm run build` |
| Lint frontend | `npm --prefix frontend run lint` |

Test details:
- Integration tests in `backend/tests/` (`auth.test.ts`, `deck-card.test.ts`, `shared-schemas.test.ts`) run against a real Postgres DB from `TEST_DATABASE_URL`; global setup recreates the schema each run (`fileParallelism: false`). Never point `TEST_DATABASE_URL` at production.
- DB-free unit tests live in `backend/vitest.unit.config.mts`: `shared-schemas.test.ts`, `srs.service.test.ts`, `content.service.test.ts`, `ai-helpers.test.ts`, and `m1-auth-lifecycle.test.ts`.
- On Windows sandboxes, if Vitest hits `EPERM` on cache or `tsc` hits `EPERM` on `backend/dist`, use `$env:LOCALAPPDATA = $env:TEMP; npx vitest run --config vitest.unit.config.mts --configLoader native` and `--incremental false` for `frontend` `tsc --noEmit`.

## 2. Shared schemas (single source of truth)

`shared/schemas.ts` is the only source of truth for Zod request/response schemas. It is copied to:
- `backend/shared/schemas.ts`
- `frontend/lib/shared/schemas.ts`

via `npm run sync:shared`. `backend/tests/shared-schemas.test.ts` fails if a copy drifts. **Constraint:** `backend` uses Zod v4 while `frontend` uses Zod v3, so keep all schemas in `shared/schemas.ts` strictly within the Zod v3+v4 compatible subset. Also note `validateBody` replaces `req.body` with parsed data, stripping unlisted fields.

## 3. Architecture (big picture)

The app is two independently deployed projects: backend (Express 5, Render, `:5000`) and frontend (Next.js 16 App Router, Vercel, `:3001` or `:3000` in dev). They talk over HTTP with httpOnly cookie auth.

- **Backend** (`backend/`):
  - `backend/src/app.ts` — `createApp()` builds the Express app (`helmet`, DB readiness probe in `/api/health` mounted before limiters, CORS, cookie parsing, `/api/cron` before `originGuard`, `originGuard`, `globalLimiter`, pino HTTP logging with `x-request-id`, central JSON error handler).
  - `backend/src/index.ts` — `listen`, daily cleanup for stale `refresh_tokens` and `verification_tokens`, and graceful shutdown.
  - `backend/config.ts` — env parsing (`config` + `assertAuthConfig`). Default dev `CORS_ORIGINS` allows both `3001` and `3000`. Production boot fails if `JWT_SECRET` is missing or `< 16` chars.
  - `backend/auth/` — JWT sign/verify, `toPublicUser`, httpOnly cookies (`fl_access`, `fl_refresh`, `fl_session`).
  - `backend/middleware/` — `auth`, `rateLimit` (`express-rate-limit`, single source), `originGuard`, `validate`.
  - `backend/services/` — `srs.service.ts`, `content.service.ts`, `email.service.ts` (Resend / dev preview / test outbox; fails closed in prod if key missing), `oauth.service.ts` (Google OAuth PKCE), `starter-decks.ts`, `import-export.service.ts` (CSV/TSV/Quizlet/JSON/Anki `.apkg` via `node:sqlite`), `analytics.service.ts`, `reminder.service.ts`, and modular `ai/` (`openrouter.client.ts`, `document-parser.ts`, `prompts.ts`).
  - `backend/db/` — `db` (pg pool), `queries.ts` (logs + re-throws raw pg errors), `refresh-tokens.ts`, `verification-tokens.ts`, `schema.sql`.
  - `backend/migrations/` — ESM `node-pg-migrate` files through `1799000000000_m3-goals-freeze-reminders.js`.

**Frontend** (`frontend/`):
- **Design System (`Warm Paper & Terracotta Ink`):** `Instrument Sans` (`--font-sans`), `Newsreader` (`--font-display`, Landing H1 only), `Geist Mono` (`--font-mono`, `tabular-nums`), warm paper (`--paper-bg`) for public/auth pages, neutral graphite for workspace, terracotta ink (`--primary`) single accent, `240px` (`w-60`) sidebar (`md:ml-60` on workspace pages), `.keycap` signature, uniform `16px` `strokeWidth={1.5}` Lucide icons.
- **State & Data:** TanStack Query v5 hooks in `frontend/hooks/` (`useDecks`, `useCards`, `useUser`, `useStudyStats`, `usePaths`, etc.) wrapping services in `frontend/services/`.
- `frontend/app/` — App Router routes: `/`, `/onboarding`, `/decks`, `/decks/new`, `/decks/[id]`, `/decks/[id]/coach`, `/study`, `/study/[id]`, `/study/today`, `/analytics`, `/paths`, `/settings`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/terms`, `/privacy`.
- `frontend/lib/api-client.ts` — axios instance with `withCredentials: true` and single-flight refresh interceptor.
- `frontend/context/auth-context.tsx` — cookie-driven auth state + `refreshProfile()`.
- `frontend/proxy.ts` — route gate checking session hint cookies; update `config.matcher` whenever adding new protected routes.

**Auth & SM-2:**
- 3 httpOnly cookies: `fl_access` (15m, `path=/`), `fl_refresh` (30d opaque, `path=/api/auth`), `fl_session` (hint flag, `path=/`).
- Refresh tokens rotate with family reuse detection; password reset & revoke-all invalidate all user refresh tokens; Google OAuth uses PKCE + `fl_oauth_state` cookie.
- SM-2 supports 4 explicit ratings (`again`, `hard`, `good`, `easy`) + legacy `difficulty` mapping, logging every review to `review_logs` using DB `CURRENT_TIMESTAMP`.

## 4. Roadmap & Commercialization

`docs/COMMERCIAL_ROADMAP.md` tracks the 5 commercial milestones (Milestones 1 & 3 completed; Milestones 2, 4, 5 cover Billing/AI Quotas, Community `/explore` + Pro Moat, and PWA/i18n/Admin). `.cursor/plans/frontend_performance_optimization_f3486660.plan.md` is an older planning artifact; verify against actual code before referencing it.

## 5. Environment files

- `backend/.env` (from `backend/.env.example`) — `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGINS`, `APP_URL`, `API_PUBLIC_URL`, `OPENROUTER_API_KEY`, optional `RESEND_API_KEY`, `GOOGLE_CLIENT_ID`/`SECRET`, `SUPABASE_URL`/`SERVICE_ROLE_KEY`, `TEST_DATABASE_URL`.
- `frontend/.env.local` — `NEXT_PUBLIC_API_URL=http://localhost:5000`.
