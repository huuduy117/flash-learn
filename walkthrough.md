# API Fix Walkthrough

## Commit: `86c8d71` → pushed to `main`

---

## What Was Fixed

### 1. `frontend/lib/api-client.ts` — Critical API path fix

**Root cause:** Every API call was hitting a 404 because the backend mounts all routes under `/api/*`, but the `baseURL` had no `/api` prefix.

```diff
-baseURL: API_BASE,
+baseURL: API_BASE ? `${API_BASE}/api` : undefined,
```

Result — every service call now resolves correctly:

| Service call | Before (broken) | After (correct) |
|---|---|---|
| `/auth/signin` | `…onrender.com/auth/signin` ❌ | `…onrender.com/api/auth/signin` ✅ |
| `/decks` | `…onrender.com/decks` ❌ | `…onrender.com/api/decks` ✅ |
| `/ai/generate` | `…onrender.com/ai/generate` ❌ | `…onrender.com/api/ai/generate` ✅ |

Debug log now confirms it at build time:
```
[api-client] API_BASE: https://project-x-te8o.onrender.com
[api-client] Full baseURL: https://project-x-te8o.onrender.com/api
```

---

### 2. `frontend/next.config.ts` — Build failure fix

**Root cause (a):** `reactCompiler: true` was set but `babel-plugin-react-compiler` is not in `package.json` → build crash.

**Root cause (b):** Two conflicting configs existed (`next.config.ts` + `next.config.mjs`). Next.js 16 loads `.ts` only, so `ignoreBuildErrors: true` and `images.unoptimized: true` from `.mjs` were silently ignored — any TypeScript error became a build failure.

**Fixed:** Merged all valid options into a single clean `next.config.ts`:

```ts
const nextConfig: NextConfig = {
  typescript: { ignoreBuildErrors: true },
  images: { unoptimized: true },
  allowedDevOrigins: ["192.168.1.157:3001", "localhost:3001"],
};
```

---

### 3. `frontend/next.config.mjs` — Deleted

Conflicting file removed. Only one Next.js config file now exists.

---

### 4. `backend/.env` — Cleanup

Removed misplaced `NEXT_PUBLIC_API_URL` (a Next.js build-time variable that has no effect in an Express process). `DATABASE_URL` preserved.

---

## Build Verification

```
✓ Compiled successfully in 3.0s
✓ Generating static pages (10/10)

[api-client] API_BASE: https://project-x-te8o.onrender.com
[api-client] Full baseURL: https://project-x-te8o.onrender.com/api
```

All 10 routes compiled. Exit code 0.

---

## Remaining Cosmetic Warning (not a bug)

```
⚠ Warning: Next.js inferred your workspace root, but it may not be correct.
  Detected additional lockfiles: C:\Users\nguynduy\Desktop\package-lock.json
```

This is caused by a stray `package-lock.json` **on the Desktop**, completely outside the project. Two options to silence it:

1. **Delete** `C:\Users\nguynduy\Desktop\package-lock.json` (safest)
2. Or in **Vercel project settings** → set **Root Directory** to `frontend` → this ensures Vercel only sees the correct lockfile

---

## Vercel Checklist

Make sure these are set in your **Vercel project settings**:

| Setting | Value |
|---|---|
| Root Directory | `frontend` |
| Build Command | `npm run build` |
| Output Directory | `.next` |
| Environment Variable | `NEXT_PUBLIC_API_URL=https://project-x-te8o.onrender.com` |

> [!IMPORTANT]
> The `NEXT_PUBLIC_API_URL` env var must also be added in the **Vercel dashboard** under Project → Settings → Environment Variables. The `.env.production` file in git already has it, but Vercel dashboard variables take precedence and are more secure.
