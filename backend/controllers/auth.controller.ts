import bcrypt from "bcrypt";
import { Response } from "express";
import { createUser, getUserByEmail, getUserById } from "../db/queries";
import { AuthRequest } from "../middleware/auth";
import { config } from "../config";
import { logger } from "../logger";
import { setAuthCookies, clearAuthCookies } from "../auth/cookies";
import {
  createRefreshTokenValue,
  hashRefreshToken,
  newFamilyId,
  refreshTokenExpiry,
  signAccessToken,
} from "../auth/tokens";
import { createRefreshToken, rotateRefreshToken, revokeRefreshToken } from "../db/refresh-tokens";
import type { SignupInput, SigninInput } from "../shared/schemas";

const BCRYPT_ROUNDS = 10;

const publicUser = (user: { id: number; name?: string | null; email: string }) => ({
  id: user.id,
  name: user.name || user.email.split("@")[0],
  email: user.email,
});

const requestMeta = (req: AuthRequest) => ({
  userAgent: req.get("user-agent") ?? null,
  ip: req.ip ?? null,
});

const noStore = (res: Response) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Pragma", "no-cache");
};

/** Creates a brand-new token family (fresh login) and sets both cookies. */
const startSession = async (
  req: AuthRequest,
  res: Response,
  user: { id: number; name?: string | null; email: string },
) => {
  const refreshToken = createRefreshTokenValue();
  const familyId = newFamilyId();
  const { userAgent, ip } = requestMeta(req);

  await createRefreshToken({
    userId: user.id,
    tokenHash: hashRefreshToken(refreshToken),
    familyId,
    expiresAt: refreshTokenExpiry(),
    userAgent,
    ip,
  });

  setAuthCookies(res, {
    accessToken: signAccessToken(user.id),
    refreshToken,
  });

  logger.info({ userId: user.id, familyId }, "session_started");
};

export const signup = async (req: AuthRequest, res: Response) => {
  try {
    const { name, email, password } = req.body as SignupInput;

    const existingUser = await getUserByEmail(email);
    if (existingUser) {
      return res.status(409).json({
        message: "User already exists",
        code: "EMAIL_TAKEN",
      });
    }

    const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const result = await createUser(name, email, hashedPassword);
    const userId = result.insertId;

    const user = { id: userId, name, email };
    await startSession(req, res, user);

    noStore(res);
    logger.info({ userId }, "signup_success");
    return res.status(201).json({
      message: "User created successfully",
      user,
    });
  } catch (error) {
    logger.error({ err: error }, "signup_failed");
    return res.status(500).json({
      message: "Signup failed",
      code: "SIGNUP_FAILED",
    });
  }
};

export const signin = async (req: AuthRequest, res: Response) => {
  try {
    const { email, password } = req.body as SigninInput;

    const user = await getUserByEmail(email);
    if (!user) {
      // Same message/shape as a wrong password: no account enumeration.
      return res.status(401).json({
        message: "Invalid credentials",
        code: "INVALID_CREDENTIALS",
      });
    }

    const isValidPassword = await bcrypt.compare(password, user.password_hash);
    if (!isValidPassword) {
      logger.warn({ userId: user.id }, "signin_bad_password");
      return res.status(401).json({
        message: "Invalid credentials",
        code: "INVALID_CREDENTIALS",
      });
    }

    await startSession(req, res, {
      id: user.id,
      name: user.name,
      email: user.email,
    });

    noStore(res);
    logger.info({ userId: user.id }, "signin_success");
    return res.json({
      message: "Signed in successfully",
      user: publicUser(user),
    });
  } catch (error) {
    logger.error({ err: error }, "signin_failed");
    return res.status(500).json({
      message: "Signin failed",
      code: "SIGNIN_FAILED",
    });
  }
};

/**
 * Rotating refresh. The refresh cookie is scoped to /api/auth, so it is never
 * sent to deck/card/AI endpoints.
 */
export const refresh = async (req: AuthRequest, res: Response) => {
  const presented = req.cookies?.[config.cookie.refreshName] as string | undefined;

  if (!presented) {
    clearAuthCookies(res);
    return res.status(401).json({
      message: "No refresh token",
      code: "NO_REFRESH_TOKEN",
    });
  }

  try {
    const nextRefreshToken = createRefreshTokenValue();
    const { userAgent, ip } = requestMeta(req);

    const result = await rotateRefreshToken(hashRefreshToken(presented), {
      tokenHash: hashRefreshToken(nextRefreshToken),
      expiresAt: refreshTokenExpiry(),
      userAgent,
      ip,
    });

    if (result.status !== "rotated") {
      clearAuthCookies(res);
      if (result.status === "reuse") {
        // Possible token theft: every session of this family is now revoked.
        logger.warn({ userId: result.userId }, "refresh_reuse_logout");
      } else {
        logger.debug({ status: result.status }, "refresh_rejected");
      }
      return res.status(401).json({
        message: "Session expired, please sign in again",
        code: "SESSION_EXPIRED",
      });
    }

    const user = await getUserById(result.userId);
    if (!user) {
      clearAuthCookies(res);
      return res.status(401).json({
        message: "User not found",
        code: "USER_NOT_FOUND",
      });
    }

    setAuthCookies(res, {
      accessToken: signAccessToken(user.id),
      refreshToken: nextRefreshToken,
    });

    noStore(res);
    logger.debug({ userId: user.id }, "session_refreshed");
    return res.json({
      message: "Session refreshed",
      user: publicUser(user),
    });
  } catch (error) {
    logger.error({ err: error }, "refresh_failed");
    clearAuthCookies(res);
    return res.status(500).json({
      message: "Failed to refresh session",
      code: "REFRESH_FAILED",
    });
  }
};

export const logout = async (req: AuthRequest, res: Response) => {
  const presented = req.cookies?.[config.cookie.refreshName] as string | undefined;

  try {
    if (presented) {
      await revokeRefreshToken(hashRefreshToken(presented));
    }
  } catch (error) {
    // Logout must always succeed client-side, even if the DB is down.
    logger.warn({ err: error }, "logout_revoke_failed");
  }

  clearAuthCookies(res);
  noStore(res);
  logger.debug({ userId: req.userId }, "session_logged_out");
  return res.json({ message: "Signed out successfully" });
};

export const getProfile = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const user = await getUserById(userId);
    if (!user) {
      return res.status(404).json({ message: "User not found", code: "USER_NOT_FOUND" });
    }

    noStore(res);
    return res.json({
      message: "Profile fetched successfully",
      user: {
        id: user.id,
        name: user.name || user.email.split("@")[0],
        email: user.email,
        avatar: user.avatar ?? null,
        streak: user.streak ?? 0,
      },
    });
  } catch (error) {
    logger.error({ err: error, userId: req.userId }, "get_profile_failed");
    return res.status(500).json({
      message: "Failed to get profile",
      code: "PROFILE_FAILED",
    });
  }
};
