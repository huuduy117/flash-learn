import dotenv from "dotenv";

dotenv.config({ quiet: process.env.NODE_ENV === "test" });

const nodeEnv = process.env.NODE_ENV ?? "development";
const isProd = nodeEnv === "production";
const isTest = nodeEnv === "test";

const parseBool = (value: string | undefined, fallback: boolean): boolean => {
  if (value == null || value === "") return fallback;
  return ["1", "true", "yes", "on"].includes(value.toLowerCase());
};

const parseOrigins = (value: string | undefined): string[] => {
  const raw = value?.trim()
    ? value
    : "http://localhost:3001,http://127.0.0.1:3001,http://localhost:3000,http://127.0.0.1:3000";
  return raw
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
};

/**
 * Cross-site cookies (frontend on vercel.app -> API on onrender.com) need
 * SameSite=None + Secure. Same-site setups (localhost:3001 -> localhost:5000)
 * should use Lax so the cookie never lands on cross-site POSTs.
 */
const cookieSameSite = (
  process.env.COOKIE_SAMESITE ??
  (isProd ? "none" : "lax")
).toLowerCase() as "lax" | "strict" | "none";

const cookieSecure = parseBool(process.env.COOKIE_SECURE, isProd);

if (cookieSameSite === "none" && !cookieSecure) {
  throw new Error(
    "COOKIE_SAMESITE=none requires COOKIE_SECURE=true (browsers reject insecure SameSite=None cookies)",
  );
}

export const config = {
  nodeEnv,
  isProd,
  isTest,
  port: Number(process.env.PORT ?? 5000),

  jwtSecret: process.env.JWT_SECRET ?? "",
  accessTokenTtl: process.env.ACCESS_TOKEN_TTL ?? "15m",
  refreshTokenTtlDays: Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? 30),

  cookie: {
    accessName: "fl_access",
    refreshName: "fl_refresh",
    // Non-sensitive hint cookie (path=/) so server-side middleware can tell
    // that a refresh token exists even though it is scoped to /api/auth.
    sessionName: "fl_session",
    secure: cookieSecure,
    sameSite: cookieSameSite,
    domain: process.env.COOKIE_DOMAIN || undefined,
    // Refresh cookie is scoped to the auth endpoints; it is never sent with
    // deck/card/AI requests.
    refreshPath: "/api/auth",
  },

  corsOrigins: parseOrigins(process.env.CORS_ORIGINS),

  appUrl: (
    process.env.APP_URL?.trim() ||
    parseOrigins(process.env.CORS_ORIGINS)[0] ||
    "http://localhost:3001"
  ).replace(/\/$/, ""),

  apiPublicUrl: (
    process.env.API_PUBLIC_URL?.trim() ||
    `http://localhost:${Number(process.env.PORT ?? 5000)}`
  ).replace(/\/$/, ""),

  email: {
    resendApiKey: process.env.RESEND_API_KEY?.trim() || "",
    from:
      process.env.EMAIL_FROM?.trim() ||
      "FlashLearn <noreply@flashlearn.app>",
  },

  oauth: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID?.trim() || "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET?.trim() || "",
      callbackUrl: process.env.GOOGLE_CALLBACK_URL?.trim() || "",
    },
  },

  cronSecret: process.env.CRON_SECRET?.trim() || "",

  rateLimitDisabled: isTest || parseBool(process.env.RATE_LIMIT_DISABLED, false),

  logLevel: process.env.LOG_LEVEL ?? (isTest ? "silent" : "info"),
  logPretty: parseBool(process.env.LOG_PRETTY, false),
};

export const assertAuthConfig = (): void => {
  if (config.jwtSecret && config.jwtSecret.length >= 16) return;
  const message =
    "JWT_SECRET is missing or too short (min 16 chars). Set it in backend/.env before starting the API.";
  if (config.isProd) throw new Error(message);
  // Never boot production with a silent fallback secret.
  console.warn(`[config] ${message}`);
};
