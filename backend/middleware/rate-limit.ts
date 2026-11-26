import { Response, NextFunction } from "express";
import { AuthRequest } from "./auth";

interface RateLimiterOptions {
  windowMs: number;
  max: number;
  message: string;
}

/**
 * Zero-dependency in-memory sliding-window rate limiter keyed by user ID or IP.
 */
export function createRateLimiter({
  windowMs,
  max,
  message,
}: RateLimiterOptions) {
  const hits = new Map<string, number[]>();

  const cleanupInterval = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [key, timestamps] of hits.entries()) {
      const active = timestamps.filter((ts) => ts > cutoff);
      if (active.length === 0) {
        hits.delete(key);
      } else {
        hits.set(key, active);
      }
    }
  }, Math.max(windowMs, 60_000));

  cleanupInterval.unref();

  return (req: AuthRequest, res: Response, next: NextFunction) => {
    const key = req.userId ? `user:${req.userId}` : `ip:${req.ip || "unknown"}`;
    const now = Date.now();
    const cutoff = now - windowMs;

    const recent = (hits.get(key) ?? []).filter((ts) => ts > cutoff);

    if (recent.length >= max) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((recent[0] + windowMs - now) / 1000),
      );
      res.setHeader("Retry-After", String(retryAfterSec));
      return res.status(429).json({ message });
    }

    recent.push(now);
    hits.set(key, recent);
    return next();
  };
}
