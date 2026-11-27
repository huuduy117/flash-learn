# Setup & Verification Guide

Use this guide to run FlashLearn locally and verify all core flows end-to-end. For architecture details and production deployment, see [README.md](README.md) and [docs/COMMERCIAL_ROADMAP.md](docs/COMMERCIAL_ROADMAP.md).

---

## 1. Prerequisites

- **Node.js** ≥ 20 and **npm** ≥ 10
- **PostgreSQL** (hosted **Supabase** via pooler host recommended, or local Postgres)
- **OpenRouter API Key** (`OPENROUTER_API_KEY`) for AI Studio, On-Card Assistant, Practice Coach, and Learning Paths

---

## 2. Install & Configure

```bash
# From repo root
npm run install:all
cp backend/.env.example backend/.env
```

Edit `backend/.env`:

1. **`DATABASE_URL`**: Use the Supabase **pooler** connection string (`aws-...pooler.supabase.com:5432`, not the direct `db.<ref>.supabase.co` IPv6 host) or your local Postgres URL.
2. **`JWT_SECRET`**: Must be at least 16 characters (48+ random bytes recommended):
   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
   ```
3. **`OPENROUTER_API_KEY`**: Required for AI features.
4. **`APP_URL` / `CORS_ORIGINS`**:
   - Default frontend dev runs on `http://localhost:3001` (CORS allows both `3001` and `3000` in dev).
   - If you run Next.js on `:3000`, set `APP_URL=http://localhost:3000` so email verification and password-reset links point to `:3000`.
5. **Optional integrations**:
   - `RESEND_API_KEY` & `EMAIL_FROM` (when omitted locally, verification/reset links print to backend logs)
   - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` (enables **Continue with Google**)
   - `SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY` (enables avatar and card image uploads)
   - `SENTRY_DSN` (reports 5xx backend errors)

Ensure `frontend/.env.local` contains:

```env
NEXT_PUBLIC_API_URL=http://localhost:5000
```

---

## 3. Run Database Migrations

```bash
cd backend
npm run migrate
```

Verify migration status or roll back one step if needed with `npm run migrate:down`.

---

## 4. Start Local Servers

Open two terminals:

```bash
# Terminal 1 — Backend (http://localhost:5000)
npm run dev:backend

# Terminal 2 — Frontend (http://localhost:3001)
npm run dev:frontend
```

Verify backend liveness & DB connectivity:

```bash
curl http://localhost:5000/api/health
# Expected: { "ok": true, "db": "up", "service": "FlashLearn API", ... }
```

> **Note:** Do not run `npm run build` inside `frontend/` while `next dev` is running, as it overwrites `frontend/.next` and causes stale static chunk errors. If that happens, stop `next dev`, delete `frontend/.next`, and restart `next dev`.

---

## 5. Verification Checklist

- [ ] **Signup & Verification:** Register at `/register` → httpOnly session cookies set (`fl_access`, `fl_refresh`, `fl_session`) → copy the `/verify-email?token=...` link from backend logs (or inbox) → confirm email verifies cleanly.
- [ ] **Password Reset:** Submit `/forgot-password` → open `/reset-password?token=...` from logs/inbox → set new password → sign in on `/login`.
- [ ] **Security Settings:** In `/settings`, test updating password and **Sign out all devices**.
- [ ] **Dual-Track Decks & Study:** Create `language` or `knowledge` deck at `/decks/new`, review with `again`/`hard`/`good`/`easy`, check `/study/today`.
- [ ] **AI Studio, Coach & Paths:** Preview/edit cards from topic, pasted notes, or `.txt`/`.md`/`.pdf` upload, and test `/decks/[id]/coach` + `/paths`.
- [ ] **Automated Checks:**
  ```bash
  npm run check:shared
  cd backend && npm run test:unit && npx tsc --noEmit
  cd ../frontend && npx tsc --noEmit --incremental false
  ```
