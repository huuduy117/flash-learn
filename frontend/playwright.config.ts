import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests.
 *
 * Both servers are started automatically:
 *  - backend  (Express) on http://localhost:5000
 *  - frontend (Next.js) on http://localhost:3001
 *
 * Run `npm run test:e2e:install` once to download Chromium.
 *
 * NOTE: the backend uses the real .env database. Tests create throwaway users
 * (e2e_<timestamp>@example.com) and decks prefixed with "E2E", so they are
 * harmless, but do not point this at production data.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 20_000 },
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI
    ? [["list"], ["html", { open: "never" }]]
    : [["list"]],
  use: {
    baseURL: "http://localhost:3001",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: [
    {
      command: "npm run dev",
      cwd: path.resolve(__dirname, "../backend"),
      url: "http://localhost:5000/api/health",
      // Reuse a dev server you already have running locally; always start a
      // fresh one in CI.
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
      env: {
        NODE_ENV: "development",
        LOG_LEVEL: "warn",
        // Signup/login happen twice per run; the real limit (10/15min) is fine,
        // but a full suite would eventually trip it.
        RATE_LIMIT_DISABLED: "true",
      },
    },
    {
      command: "npm run dev",
      cwd: __dirname,
      url: "http://localhost:3001/login",
      reuseExistingServer: !process.env.CI,
      timeout: 300_000,
      env: {
        NEXT_PUBLIC_API_URL: "http://localhost:5000",
        NEXT_TELEMETRY_DISABLED: "1",
      },
    },
  ],
});
