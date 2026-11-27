import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { Request } from "express";
import { config } from "../config";
import { AuthRequest } from "./auth";

const jsonMessage = (message: string) => ({ message, code: "RATE_LIMITED" });

const common = {
  standardHeaders: "draft-7" as const,
  legacyHeaders: false,
  skip: () => config.rateLimitDisabled,
};

/** Signup is the most expensive auth call (bcrypt) — keep it strict. */
export const signupLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: jsonMessage("Too many signup attempts. Try again in 15 minutes."),
});

export const signinLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: jsonMessage("Too many sign-in attempts. Try again in 15 minutes."),
});

export const forgotPasswordLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 5,
  message: jsonMessage(
    "Too many password reset requests. Try again in 15 minutes.",
  ),
});

export const verifyResendLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 5,
  keyGenerator: (req: Request) => {
    const userId = (req as AuthRequest).userId;
    if (userId) return `user:${userId}:verify`;
    return `ip:${ipKeyGenerator(req.ip ?? "unknown")}:verify`;
  },
  message: jsonMessage(
    "Too many verification email requests. Try again in 15 minutes.",
  ),
});

/** Refreshes are cheap but frequent (every ~15 min per tab). */
export const refreshLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 120,
  message: jsonMessage("Too many token refreshes. Try again shortly."),
});

/**
 * AI generation costs money/quota, so the bucket is per authenticated user
 * (falling back to IP for unauthenticated calls). Must run AFTER authMiddleware.
 */
export const aiLimiter = rateLimit({
  ...common,
  windowMs: 60 * 60 * 1000,
  limit: 20,
  keyGenerator: (req: Request) => {
    const userId = (req as AuthRequest).userId;
    if (userId) return `user:${userId}`;
    return `ip:${ipKeyGenerator(req.ip ?? "unknown")}`;
  },
  message: jsonMessage(
    "AI generation limit reached (20/hour). Try again later.",
  ),
});

/**
 * Lighter interactive tutor calls (explain, sentence/Feynman coach, roleplay turns).
 */
export const aiInteractiveLimiter = rateLimit({
  ...common,
  windowMs: 60 * 60 * 1000,
  limit: 60,
  keyGenerator: (req: Request) => {
    const userId = (req as AuthRequest).userId;
    if (userId) return `user:${userId}:interactive`;
    return `ip:${ipKeyGenerator(req.ip ?? "unknown")}:interactive`;
  },
  message: jsonMessage(
    "AI tutor limit reached (60/hour). Try again later.",
  ),
});

/** Broad safety net for the rest of the API. */
export const globalLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 1000,
  message: jsonMessage("Too many requests. Please slow down."),
});
