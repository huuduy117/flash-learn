import { NextFunction, Request, Response } from "express";
import { config } from "../config";
import { logger } from "../logger";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

const normalizedOrigins = config.corsOrigins.map((origin) => {
  try {
    return new URL(origin).origin;
  } catch {
    return origin.replace(/\/$/, "");
  }
});

export const isAllowedOrigin = (value: string): boolean => {
  try {
    return normalizedOrigins.includes(new URL(value).origin);
  } catch {
    return false;
  }
};

/**
 * CSRF defence for cookie-based auth.
 *
 * SameSite already blocks most cross-site form posts, but `SameSite=None`
 * (required when frontend and API live on different domains) loses that
 * protection. So for every state-changing request that carries an Origin
 * header we require that Origin to be in CORS_ORIGINS.
 *
 * Requests without Origin (curl, server-to-server, supertest) are allowed:
 * they cannot be triggered by a victim's browser.
 */
export const originGuard = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (SAFE_METHODS.has(req.method.toUpperCase())) return next();

  const origin = req.headers.origin;
  if (!origin) return next();

  if (isAllowedOrigin(origin)) return next();

  logger.warn({ origin, method: req.method, path: req.path }, "csrf_origin_rejected");
  return res.status(403).json({
    message: "Origin not allowed",
    code: "ORIGIN_NOT_ALLOWED",
  });
};
