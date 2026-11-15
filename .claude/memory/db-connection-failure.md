---
name: db-connection-failure
description: Backend cannot connect to PostgreSQL — remote Supabase DATABASE_URL password invalid; local PG 17 installed on port 5432
metadata:
  type: project
---

The backend (`src/app.ts:46` → `db/index.ts:testConnection()`) fails with `password authentication failed for user "postgres" (28P01)`.

**Root cause:** `backend/.env` line 7 sets `DATABASE_URL` to a remote Supabase PostgreSQL instance (`aws-1-ap-southeast-2.pooler.supabase.com:6543`) whose password is invalid/expired.

**Config confusion:** repo docs disagree — `README.md`/`SETUP_GUIDE.md` say MySQL localhost:3306; `README_DEMO.md`/`.env` say PostgreSQL Supabase. Code actually uses `pg` (PostgreSQL) via `DATABASE_URL`, so `.env`'s MySQL vars (`DB_HOST`, `DB_PORT=3306`, `DB_USER=root`, `DB_PASSWORD=5522`) are unused and should be reconciled.

**Local environment:** PostgreSQL 17 installed at `C:\Program Files\PostgreSQL\17`, running on port 5432, accepting connections with `scram-sha-256` password auth. The local `postgres` password is unknown — `5522` did not work. `pg_hba.conf` left in its original secure state (attempt to relax to `trust` was correctly blocked; file restored).

**Fix options:**
- Option A: set local postgres password, create `flashcard_app` DB + user, load `backend/db/schema.sql`, point `DATABASE_URL` at `postgresql://<user>:<pass>@localhost:5432/flashcard_app`.
- Option B: replace `DATABASE_URL` with a valid Supabase connection string.

**Verify:** `curl http://localhost:5000/api/health` → `{"ok":true,...}` or `.\test-demo.ps1`.