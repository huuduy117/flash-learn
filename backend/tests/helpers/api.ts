import request from "supertest";
import type TestAgent from "supertest/lib/agent";
import { createApp } from "../../src/app";
import { db } from "../../db/index";

export const app = createApp();

export type Agent = TestAgent;

export const newAgent = (): Agent => request.agent(app);

export const truncateAll = async (): Promise<void> => {
  await db.query(
    "TRUNCATE refresh_tokens, study_sessions, cards, decks, users RESTART IDENTITY CASCADE",
  );
};

/** Extracts a cookie value from a supertest response's Set-Cookie headers. */
export const cookieValue = (
  response: request.Response,
  name: string,
): string | undefined => {
  const raw = response.headers["set-cookie"] as unknown as
    | string[]
    | string
    | undefined;
  const cookies = Array.isArray(raw) ? raw : raw ? [raw] : [];
  for (const cookie of cookies) {
    const match = new RegExp(`(?:^|,\\s*)${name}=([^;]*)`).exec(cookie);
    if (match) return decodeURIComponent(match[1]);
  }
  return undefined;
};

export const hasCookieFlag = (
  response: request.Response,
  name: string,
  flag: string,
): boolean => {
  const raw = response.headers["set-cookie"] as unknown as
    | string[]
    | string
    | undefined;
  const cookies = Array.isArray(raw) ? raw : raw ? [raw] : [];
  return cookies.some(
    (cookie) =>
      cookie.startsWith(`${name}=`) &&
      cookie.toLowerCase().includes(flag.toLowerCase()),
  );
};

export const signupAgent = async (
  agent: Agent,
  overrides: Partial<{ name: string; email: string; password: string }> = {},
) => {
  const email =
    overrides.email ?? `user_${Date.now()}_${Math.random().toString(36).slice(2, 8)}@example.com`;
  const password = overrides.password ?? "Sup3rSecret!";
  const name = overrides.name ?? "Test User";

  const response = await agent
    .post("/api/auth/signup")
    .send({ name, email, password });

  return { response, email, password, name };
};
