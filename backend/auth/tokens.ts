import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { config } from "../config";

export interface AccessTokenPayload {
  userId: number;
  typ: "access";
}

const TTL_UNITS_MS: Record<string, number> = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
};

export const accessTokenTtlMs = (() => {
  const match = /^(\d+)([smhd])$/.exec(config.accessTokenTtl.trim());
  if (!match) return 15 * 60 * 1000;
  return Number(match[1]) * TTL_UNITS_MS[match[2]];
})();

export const refreshTokenTtlMs = config.refreshTokenTtlDays * 24 * 60 * 60 * 1000;

const getSecret = (): string => {
  if (!config.jwtSecret) {
    throw new Error("JWT_SECRET is not configured");
  }
  return config.jwtSecret;
};

export const signAccessToken = (userId: number): string =>
  jwt.sign(
    { userId, typ: "access" } satisfies AccessTokenPayload,
    getSecret(),
    { expiresIn: config.accessTokenTtl as jwt.SignOptions["expiresIn"] },
  );

export const verifyAccessToken = (token: string): AccessTokenPayload => {
  const decoded = jwt.verify(token, getSecret()) as Partial<AccessTokenPayload>;
  if (!decoded || decoded.typ !== "access" || typeof decoded.userId !== "number") {
    throw new jwt.JsonWebTokenError("Invalid access token payload");
  }
  return decoded as AccessTokenPayload;
};

/** Opaque refresh token: 48 random bytes, never stored in plaintext. */
export const createRefreshTokenValue = (): string =>
  crypto.randomBytes(48).toString("base64url");

export const hashRefreshToken = (token: string): string =>
  crypto.createHash("sha256").update(token).digest("hex");

export const refreshTokenExpiry = (): Date =>
  new Date(Date.now() + refreshTokenTtlMs);

export const newFamilyId = (): string => crypto.randomUUID();
