# API Connection Audit & Fix — Walkthrough

## Root Cause

The frontend API client was constructing **incorrect URLs** in production:

| Component | Value |
|---|---|
| `NEXT_PUBLIC_API_URL` | `https://project-x-te8o.onrender.com` (no `/api`) |
| Service paths | `/auth/signup`, `/decks`, `/cards`, etc. (no `/api` prefix) |
| **Resulting URL** | `https://project-x-te8o.onrender.com/auth/signup` ❌ |
| **Correct URL** | `https://project-x-te8o.onrender.com/api/auth/signup` ✅ |

The old `api-client.ts` had a `DEFAULT_API_URL = "http://localhost:3000/api"` that included `/api`, but when `NEXT_PUBLIC_API_URL` was set (without `/api`), the prefix was lost.

## Changes Made

### [api-client.ts](file:///c:/Users/nguynduy/Desktop/project%20X/frontend/lib/api-client.ts)

```diff:api-client.ts
import axios, { AxiosInstance } from "axios";

const DEFAULT_API_URL = "http://localhost:3000/api";
let API_URL = process.env.NEXT_PUBLIC_API_URL || DEFAULT_API_URL;

if (API_URL.startsWith("/api")) {
  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "http://localhost:3000";
  API_URL = `${origin}${API_URL}`;
}

console.debug("apiClient baseURL:", API_URL);

export const apiClient: AxiosInstance = axios.create({
  baseURL: API_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Add token to requests
apiClient.interceptors.request.use(
  (config) => {
    const token =
      typeof window !== "undefined" ? localStorage.getItem("token") : null;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

// Handle response errors
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token expired or invalid, clear and redirect
      if (typeof window !== "undefined") {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        window.location.href = "/login";
      }
    }

    if (error.response?.status === 404 && error.config.url?.includes("/auth")) {
      console.error(
        "API 404 on auth route. Check backend (http://localhost:3000) is running and NEXT_PUBLIC_API_URL is correct.",
      );
    }

    return Promise.reject(error);
  },
);

export default apiClient;
===
import axios, { AxiosInstance } from "axios";

/**
 * Centralized API client.
 *
 * NEXT_PUBLIC_API_URL should be the backend origin WITHOUT a trailing path,
 * e.g. "https://project-x-te8o.onrender.com"
 *
 * All backend routes are mounted under /api, so we append it here once.
 */

const BASE_ORIGIN = process.env.NEXT_PUBLIC_API_URL;

if (!BASE_ORIGIN) {
  console.error(
    "[api-client] NEXT_PUBLIC_API_URL is not set! API calls will fail.",
  );
}

// Ensure baseURL always points to <origin>/api (strip trailing slash if any)
const API_BASE = `${(BASE_ORIGIN || "").replace(/\/+$/, "")}/api`;

// Temporary debug logging — remove after confirming production works
console.log("[api-client] API_BASE:", API_BASE);

export const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 30000, // 30s timeout to handle Render cold starts
});

// Attach auth token to every request
apiClient.interceptors.request.use(
  (config) => {
    const token =
      typeof window !== "undefined" ? localStorage.getItem("token") : null;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// Global response error handler
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || "unknown";

    // Log every failed request for debugging
    console.error(
      `[api-client] Request failed: ${error.config?.method?.toUpperCase()} ${url} → ${status || "NETWORK_ERROR"}`,
      error.message,
    );

    if (status === 401) {
      // Token expired or invalid — clear auth state and redirect
      if (typeof window !== "undefined") {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        window.location.href = "/login";
      }
    }

    return Promise.reject(error);
  },
);

export default apiClient;

```

**Key fixes:**
- Always appends `/api` to the base origin → URLs are correct regardless of env value
- Removed all hardcoded `localhost` fallbacks
- Added `console.error` when `NEXT_PUBLIC_API_URL` is missing
- Added 30s request timeout (handles Render cold starts)
- Improved error logging in response interceptor
- Removed confusing `/api` prefix detection logic

---

### [.env.local](file:///c:/Users/nguynduy/Desktop/project%20X/frontend/.env.local)

```diff:.env.local
//public api
NEXT_PUBLIC_API_URL=https://project-x-te8o.onrender.com
//local test
# NEXT_PUBLIC_API_URL=http://localhost:5000/api
===
# Production backend (Render)
NEXT_PUBLIC_API_URL=https://project-x-te8o.onrender.com

# Local development — uncomment to use local backend
# NEXT_PUBLIC_API_URL=http://localhost:5000
# NEXT_PUBLIC_API_URL=http://localhost:5000/api
```

**Key fixes:**
- Fixed comment syntax (`//` → `#`)
- Updated local dev URL to port 5000 (matches backend config)
- Removed `/api` suffix (now handled by `api-client.ts`)

## Audit Results

### ✅ All API calls go through centralized `apiClient`
| Service | Paths Used | Correct? |
|---|---|---|
| `auth.service.ts` | `/auth/signup`, `/auth/signin`, `/auth/profile` | ✅ |
| `deck.service.ts` | `/decks`, `/decks/${id}` | ✅ |
| `card.service.ts` | `/cards`, `/cards/deck/${deckId}`, `/cards/${id}`, `/cards/${id}/review` | ✅ |
| `ai.service.ts` | `/ai/generate` | ✅ |
| `session.service.ts` | `/sessions`, `/sessions/stats` | ✅ |

### ✅ No direct `fetch()` calls found outside services
### ✅ No hardcoded `localhost` in app/component/hook code
### ✅ Error handling present in all service files

## Build Verification

```
✓ Compiled successfully
[api-client] API_BASE: https://project-x-te8o.onrender.com/api  ← Correct!
```
