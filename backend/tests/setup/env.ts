import path from "node:path";
import dotenv from "dotenv";
import { afterAll } from "vitest";

// NOTE: this file runs BEFORE the test modules import the app, so the env
// overrides below are what the pg Pool and config module actually see.
dotenv.config({ path: path.resolve(__dirname, "../../.env.test"), quiet: true });
dotenv.config({ path: path.resolve(__dirname, "../../.env"), quiet: true });

const deriveTestUrl = (): string => {
  const explicit = process.env.TEST_DATABASE_URL;
  if (explicit) return explicit;

  const base = process.env.DATABASE_URL;
  if (!base) {
    throw new Error(
      "Set TEST_DATABASE_URL (or DATABASE_URL) in backend/.env to run integration tests.",
    );
  }
  const url = new URL(base);
  url.pathname = "/flashcard_test";
  return url.toString();
};

process.env.NODE_ENV = "test";
process.env.DATABASE_URL = deriveTestUrl();
process.env.JWT_SECRET =
  process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 16
    ? process.env.JWT_SECRET
    : "test-only-secret-do-not-use-in-production";
process.env.CORS_ORIGINS = "http://localhost:3001";
process.env.RATE_LIMIT_DISABLED = "true";
process.env.LOG_LEVEL = process.env.TEST_DEBUG ? "debug" : "silent";
process.env.COOKIE_SAMESITE = "lax";
process.env.COOKIE_SECURE = "false";
process.env.ACCESS_TOKEN_TTL = "15m";

afterAll(async () => {
  const { closeDb } = await import("../../db/index");
  await closeDb().catch(() => undefined);
});
