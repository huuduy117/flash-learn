import crypto from "node:crypto";
import bcrypt from "bcrypt";
import { Response } from "express";
import {
  createOAuthUser,
  createUser,
  findOAuthAccount,
  getUserAuthById,
  getUserByEmail,
  getUserById,
  linkOAuthAccount,
  markUserEmailVerified,
  updateUserPassword,
} from "../db/queries";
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
import {
  createRefreshToken,
  rotateRefreshToken,
  revokeRefreshToken,
  revokeAllUserTokens,
} from "../db/refresh-tokens";
import {
  consumeVerificationToken,
  issueVerificationToken,
} from "../db/verification-tokens";
import {
  sendPasswordResetEmail,
  sendVerificationEmail,
} from "../services/email.service";
import {
  buildGoogleAuthUrl,
  createPkcePair,
  exchangeGoogleCode,
  fetchGoogleUserInfo,
  getGoogleCallbackUrl,
  isGoogleOAuthConfigured,
  sanitizeNextPath,
} from "../services/oauth.service";
import type {
  ChangePasswordInput,
  ForgotPasswordInput,
  ResetPasswordInput,
  SigninInput,
  SignupInput,
  VerifyEmailInput,
} from "../shared/schemas";

const BCRYPT_ROUNDS = 10;
const EMAIL_VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;
const OAUTH_STATE_COOKIE = "fl_oauth_state";
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;

const publicUser = (user: any) => ({
  id: user.id,
  name: user.name || user.email.split("@")[0],
  email: user.email,
  avatar: user.avatar ?? null,
  streak: user.streak ?? 0,
  emailVerified: Boolean(user.email_verified_at),
  role: user.role ?? "user",
  hasPassword:
    typeof user.has_password === "boolean"
      ? user.has_password
      : Boolean(user.password_hash),
});

const requestMeta = (req: AuthRequest) => ({
  userAgent: req.get("user-agent") ?? null,
  ip: req.ip ?? null,
});

const noStore = (res: Response) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Pragma", "no-cache");
};

const oauthCookieOptions = () => ({
  httpOnly: true,
  secure: config.cookie.secure,
  sameSite:
    config.cookie.sameSite === "none" ? ("none" as const) : ("lax" as const),
  path: "/api/auth/oauth",
  ...(config.cookie.domain ? { domain: config.cookie.domain } : {}),
});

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

export const getProviders = (_req: AuthRequest, res: Response) => {
  return res.json({
    google: isGoogleOAuthConfigured(),
  });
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

    const user = {
      id: userId,
      name,
      email,
      email_verified_at: null,
      role: "user",
      has_password: true,
    };
    await startSession(req, res, user);

    try {
      const verificationToken = await issueVerificationToken(
        userId,
        "verify_email",
        EMAIL_VERIFY_TTL_MS,
      );
      void sendVerificationEmail({
        to: email,
        name,
        token: verificationToken,
      }).catch((mailErr) => {
        logger.warn(
          { err: mailErr, userId },
          "signup_verification_email_failed",
        );
      });
    } catch (tokenErr) {
      logger.warn(
        { err: tokenErr, userId },
        "signup_verification_token_failed",
      );
    }

    noStore(res);
    logger.info({ userId }, "signup_success");
    return res.status(201).json({
      message: "User created successfully",
      user: publicUser(user),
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
    if (!user || !user.password_hash) {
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
      user: publicUser({ ...user, has_password: true }),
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
  const presented = req.cookies?.[config.cookie.refreshName] as
    | string
    | undefined;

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
  const presented = req.cookies?.[config.cookie.refreshName] as
    | string
    | undefined;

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
      return res
        .status(404)
        .json({ message: "User not found", code: "USER_NOT_FOUND" });
    }

    noStore(res);
    return res.json({
      message: "Profile fetched successfully",
      user: publicUser(user),
    });
  } catch (error) {
    logger.error({ err: error, userId: req.userId }, "get_profile_failed");
    return res.status(500).json({
      message: "Failed to get profile",
      code: "PROFILE_FAILED",
    });
  }
};

export const verifyEmail = async (req: AuthRequest, res: Response) => {
  try {
    const { token } = req.body as VerifyEmailInput;
    const result = await consumeVerificationToken(token, "verify_email");

    if (result.status !== "valid") {
      return res.status(400).json({
        message: "Verification link is invalid or has expired",
        code: "INVALID_OR_EXPIRED_TOKEN",
      });
    }

    await markUserEmailVerified(result.userId);
    noStore(res);
    logger.info({ userId: result.userId }, "email_verified");

    return res.json({
      message: "Email verified successfully",
    });
  } catch (error) {
    logger.error({ err: error }, "verify_email_failed");
    return res.status(500).json({
      message: "Failed to verify email",
      code: "VERIFY_EMAIL_FAILED",
    });
  }
};

export const resendVerification = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const user = await getUserById(userId);
    if (!user) {
      return res
        .status(404)
        .json({ message: "User not found", code: "USER_NOT_FOUND" });
    }

    if (user.email_verified_at) {
      return res.json({
        message: "Email is already verified",
        alreadyVerified: true,
      });
    }

    const token = await issueVerificationToken(
      user.id,
      "verify_email",
      EMAIL_VERIFY_TTL_MS,
    );
    await sendVerificationEmail({
      to: user.email,
      name: user.name,
      token,
    });

    noStore(res);
    logger.info({ userId: user.id }, "verification_email_resent");
    return res.json({
      message: "Verification email sent",
      alreadyVerified: false,
    });
  } catch (error) {
    logger.error({ err: error, userId: req.userId }, "resend_verification_failed");
    return res.status(500).json({
      message: "Failed to send verification email",
      code: "RESEND_VERIFICATION_FAILED",
    });
  }
};

export const forgotPassword = async (req: AuthRequest, res: Response) => {
  const genericResponse = {
    message: "If an account exists for that email, a reset link has been sent.",
  };

  try {
    const { email } = req.body as ForgotPasswordInput;
    const user = await getUserByEmail(email);

    if (user) {
      try {
        const token = await issueVerificationToken(
          user.id,
          "reset_password",
          PASSWORD_RESET_TTL_MS,
        );
        await sendPasswordResetEmail({
          to: user.email,
          name: user.name,
          token,
        });
        logger.info({ userId: user.id }, "password_reset_email_sent");
      } catch (mailErr) {
        // Still return 200 so account existence is never leaked.
        logger.warn({ err: mailErr, userId: user.id }, "password_reset_send_failed");
      }
    }

    noStore(res);
    return res.json(genericResponse);
  } catch (error) {
    logger.error({ err: error }, "forgot_password_failed");
    return res.status(500).json({
      message: "Failed to process password reset request",
      code: "FORGOT_PASSWORD_FAILED",
    });
  }
};

export const resetPassword = async (req: AuthRequest, res: Response) => {
  try {
    const { token, password } = req.body as ResetPasswordInput;
    const result = await consumeVerificationToken(token, "reset_password");

    if (result.status !== "valid") {
      return res.status(400).json({
        message: "Reset link is invalid or has expired",
        code: "INVALID_OR_EXPIRED_TOKEN",
      });
    }

    const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);
    await updateUserPassword(result.userId, hashedPassword);
    await revokeAllUserTokens(result.userId);
    clearAuthCookies(res);
    noStore(res);

    logger.info({ userId: result.userId }, "password_reset_completed");
    return res.json({
      message: "Password updated successfully. Please sign in with your new password.",
    });
  } catch (error) {
    logger.error({ err: error }, "reset_password_failed");
    return res.status(500).json({
      message: "Failed to reset password",
      code: "RESET_PASSWORD_FAILED",
    });
  }
};

export const changePassword = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const { currentPassword, newPassword } = req.body as ChangePasswordInput;
    const user = await getUserAuthById(userId);
    if (!user) {
      return res
        .status(404)
        .json({ message: "User not found", code: "USER_NOT_FOUND" });
    }

    if (user.password_hash) {
      if (!currentPassword) {
        return res.status(400).json({
          message: "Current password is required",
          code: "CURRENT_PASSWORD_REQUIRED",
        });
      }
      const matches = await bcrypt.compare(currentPassword, user.password_hash);
      if (!matches) {
        return res.status(400).json({
          message: "Current password is incorrect",
          code: "CURRENT_PASSWORD_INVALID",
        });
      }
    }

    const hashedPassword = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    await updateUserPassword(userId, hashedPassword);
    await revokeAllUserTokens(userId);

    // Keep the caller's active browser signed in with a fresh token family.
    await startSession(req, res, {
      id: user.id,
      name: user.name,
      email: user.email,
    });

    noStore(res);
    logger.info({ userId }, "password_changed");
    return res.json({
      message: "Password updated and other sessions signed out",
    });
  } catch (error) {
    logger.error({ err: error, userId: req.userId }, "change_password_failed");
    return res.status(500).json({
      message: "Failed to update password",
      code: "CHANGE_PASSWORD_FAILED",
    });
  }
};

export const revokeAllSessions = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    await revokeAllUserTokens(userId);
    clearAuthCookies(res);
    noStore(res);
    logger.info({ userId }, "all_sessions_revoked");

    return res.json({
      message: "Signed out from all devices",
    });
  } catch (error) {
    logger.error({ err: error, userId: req.userId }, "revoke_all_sessions_failed");
    return res.status(500).json({
      message: "Failed to revoke sessions",
      code: "REVOKE_SESSIONS_FAILED",
    });
  }
};

export const googleOAuthStart = (req: AuthRequest, res: Response) => {
  if (!isGoogleOAuthConfigured()) {
    return res.redirect(`${config.appUrl}/login?error=oauth_not_configured`);
  }

  const state = crypto.randomBytes(24).toString("base64url");
  const { verifier, challenge } = createPkcePair();
  const next = sanitizeNextPath(
    typeof req.query.next === "string" ? req.query.next : "/",
  );

  res.cookie(
    OAUTH_STATE_COOKIE,
    JSON.stringify({ state, verifier, next }),
    {
      ...oauthCookieOptions(),
      maxAge: OAUTH_STATE_TTL_MS,
    },
  );

  const authUrl = buildGoogleAuthUrl({
    state,
    codeChallenge: challenge,
    redirectUri: getGoogleCallbackUrl(),
  });

  return res.redirect(authUrl);
};

export const googleOAuthCallback = async (req: AuthRequest, res: Response) => {
  const clearOAuthCookie = () => {
    res.clearCookie(OAUTH_STATE_COOKIE, oauthCookieOptions());
  };

  if (!isGoogleOAuthConfigured()) {
    clearOAuthCookie();
    return res.redirect(`${config.appUrl}/login?error=oauth_not_configured`);
  }

  const errorParam = req.query.error;
  const code = typeof req.query.code === "string" ? req.query.code : "";
  const state = typeof req.query.state === "string" ? req.query.state : "";
  const rawCookie = req.cookies?.[OAUTH_STATE_COOKIE] as string | undefined;

  clearOAuthCookie();

  if (errorParam || !code || !state || !rawCookie) {
    return res.redirect(`${config.appUrl}/login?error=oauth_failed`);
  }

  let parsedState: { state?: string; verifier?: string; next?: string };
  try {
    parsedState = JSON.parse(rawCookie);
  } catch {
    return res.redirect(`${config.appUrl}/login?error=oauth_failed`);
  }

  if (
    !parsedState.state ||
    !parsedState.verifier ||
    parsedState.state !== state
  ) {
    return res.redirect(`${config.appUrl}/login?error=oauth_failed`);
  }

  try {
    const { access_token } = await exchangeGoogleCode({
      code,
      codeVerifier: parsedState.verifier,
      redirectUri: getGoogleCallbackUrl(),
    });

    const googleUser = await fetchGoogleUserInfo(access_token);
    if (!googleUser.email_verified) {
      return res.redirect(`${config.appUrl}/login?error=oauth_unverified_email`);
    }

    let user: any = null;
    const existingLink = await findOAuthAccount("google", googleUser.sub);

    if (existingLink) {
      user = await getUserById(existingLink.user_id);
    } else {
      const existingByEmail = await getUserByEmail(googleUser.email);
      if (existingByEmail) {
        user = existingByEmail;
        await linkOAuthAccount(
          existingByEmail.id,
          "google",
          googleUser.sub,
          googleUser.email,
        );
        if (!existingByEmail.email_verified_at) {
          await markUserEmailVerified(existingByEmail.id);
        }
      } else {
        const displayName =
          googleUser.name?.trim() || googleUser.email.split("@")[0];
        user = await createOAuthUser({
          name: displayName,
          email: googleUser.email,
          avatar: googleUser.picture ?? null,
          emailVerified: true,
        });
        await linkOAuthAccount(
          user.id,
          "google",
          googleUser.sub,
          googleUser.email,
        );
      }
    }

    if (!user) {
      return res.redirect(`${config.appUrl}/login?error=oauth_failed`);
    }

    await startSession(req, res, {
      id: user.id,
      name: user.name,
      email: user.email,
    });

    const redirectPath = sanitizeNextPath(parsedState.next);
    return res.redirect(`${config.appUrl}${redirectPath}`);
  } catch (error) {
    logger.error({ err: error }, "google_oauth_callback_failed");
    return res.redirect(`${config.appUrl}/login?error=oauth_failed`);
  }
};
