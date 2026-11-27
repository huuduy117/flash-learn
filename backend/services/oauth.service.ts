import crypto from "node:crypto";
import { config } from "../config";

const GOOGLE_AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const GOOGLE_USERINFO_ENDPOINT = "https://openidconnect.googleapis.com/v1/userinfo";

export const isGoogleOAuthConfigured = (): boolean =>
  Boolean(config.oauth.google.clientId && config.oauth.google.clientSecret);

export const getGoogleCallbackUrl = (): string =>
  config.oauth.google.callbackUrl ||
  `${config.apiPublicUrl}/api/auth/oauth/google/callback`;

/**
 * Ensures post-login redirects stay on the app origin and cannot become open redirects.
 */
export const sanitizeNextPath = (raw?: string | null): string => {
  if (!raw || typeof raw !== "string") return "/";
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return "/";
  if (trimmed.includes("\\") || /[\r\n]/.test(trimmed)) return "/";
  return trimmed;
};

export const createPkcePair = (): { verifier: string; challenge: string } => {
  const verifier = crypto.randomBytes(32).toString("base64url");
  const challenge = crypto
    .createHash("sha256")
    .update(verifier)
    .digest("base64url");
  return { verifier, challenge };
};

export const buildGoogleAuthUrl = ({
  state,
  codeChallenge,
  redirectUri,
}: {
  state: string;
  codeChallenge: string;
  redirectUri: string;
}): string => {
  const params = new URLSearchParams({
    client_id: config.oauth.google.clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  });

  return `${GOOGLE_AUTH_ENDPOINT}?${params.toString()}`;
};

export async function exchangeGoogleCode({
  code,
  codeVerifier,
  redirectUri,
}: {
  code: string;
  codeVerifier: string;
  redirectUri: string;
}): Promise<{ access_token: string }> {
  const response = await fetch(GOOGLE_TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: config.oauth.google.clientId,
      client_secret: config.oauth.google.clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
      code_verifier: codeVerifier,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`Google token exchange failed (${response.status}): ${text}`);
  }

  const data = (await response.json()) as { access_token?: string };
  if (!data.access_token) {
    throw new Error("Google token response did not include access_token");
  }

  return { access_token: data.access_token };
}

export interface GoogleUserInfo {
  sub: string;
  email: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
}

export async function fetchGoogleUserInfo(
  accessToken: string,
): Promise<GoogleUserInfo> {
  const response = await fetch(GOOGLE_USERINFO_ENDPOINT, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    throw new Error(`Google userinfo fetch failed (${response.status})`);
  }

  const data = (await response.json()) as Partial<GoogleUserInfo>;
  if (!data.sub || !data.email) {
    throw new Error("Google userinfo missing required sub or email");
  }

  return {
    sub: data.sub,
    email: data.email.trim().toLowerCase(),
    email_verified: Boolean(data.email_verified),
    name: data.name,
    picture: data.picture,
  };
}
