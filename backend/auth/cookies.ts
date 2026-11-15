import { Response } from "express";
import { config } from "../config";
import { accessTokenTtlMs, refreshTokenTtlMs } from "./tokens";

const baseCookieOptions = {
  httpOnly: true,
  secure: config.cookie.secure,
  sameSite: config.cookie.sameSite,
  ...(config.cookie.domain ? { domain: config.cookie.domain } : {}),
};

export const setAuthCookies = (
  res: Response,
  tokens: { accessToken: string; refreshToken: string },
): void => {
  res.cookie(config.cookie.accessName, tokens.accessToken, {
    ...baseCookieOptions,
    path: "/",
    maxAge: accessTokenTtlMs,
  });

  res.cookie(config.cookie.refreshName, tokens.refreshToken, {
    ...baseCookieOptions,
    path: config.cookie.refreshPath,
    maxAge: refreshTokenTtlMs,
  });

  // Booleans only: tells middleware "a refresh token exists" without exposing
  // the token to paths outside /api/auth.
  res.cookie(config.cookie.sessionName, "1", {
    ...baseCookieOptions,
    path: "/",
    maxAge: refreshTokenTtlMs,
  });
};

export const clearAuthCookies = (res: Response): void => {
  res.clearCookie(config.cookie.accessName, {
    ...baseCookieOptions,
    path: "/",
  });
  res.clearCookie(config.cookie.refreshName, {
    ...baseCookieOptions,
    path: config.cookie.refreshPath,
  });
  res.clearCookie(config.cookie.sessionName, {
    ...baseCookieOptions,
    path: "/",
  });
};
