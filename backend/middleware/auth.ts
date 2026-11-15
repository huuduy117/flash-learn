import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { config } from "../config";
import { verifyAccessToken } from "../auth/tokens";
import { logger } from "../logger";

export interface AuthRequest extends Request {
  userId?: number;
}

const extractToken = (req: Request): string | null => {
  // 1. httpOnly cookie (browser flow)
  const cookieToken = req.cookies?.[config.cookie.accessName];
  if (typeof cookieToken === "string" && cookieToken.length > 0) {
    return cookieToken;
  }

  // 2. Authorization header — kept for API clients, curl and integration tests.
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith("Bearer ")) {
    return authHeader.slice(7).trim() || null;
  }

  return null;
};

export const authMiddleware = (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) => {
  const token = extractToken(req);

  if (!token) {
    return res.status(401).json({
      message: "Not authenticated",
      code: "NO_TOKEN",
    });
  }

  try {
    req.userId = verifyAccessToken(token).userId;
    return next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      logger.debug({ requestId: (req as any).id }, "access_token_expired");
      return res.status(401).json({
        message: "Access token expired",
        code: "TOKEN_EXPIRED",
      });
    }

    logger.debug(
      { requestId: (req as any).id, reason: (error as Error).message },
      "invalid_access_token",
    );
    return res.status(401).json({
      message: "Invalid token",
      code: "INVALID_TOKEN",
    });
  }
};
