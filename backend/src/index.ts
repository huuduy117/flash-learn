import dotenv from "dotenv";

dotenv.config();

import { createApp } from "./app";
import { config } from "../config";
import { logger } from "../logger";
import { testConnection, closeDb } from "../db/index";
import { deleteStaleRefreshTokens } from "../db/refresh-tokens";
import { deleteStaleVerificationTokens } from "../db/verification-tokens";

const app = createApp();

// Housekeeping: expired refresh & verification tokens are useless but keep growing.
// Runs once a day; `.unref()` so it never keeps the process alive.
const refreshTokenCleanup = setInterval(
  () => {
    deleteStaleRefreshTokens()
      .then((deleted) => {
        if (deleted > 0) {
          logger.info({ deleted }, "stale_refresh_tokens_deleted");
        }
      })
      .catch((error) => {
        logger.warn({ err: error }, "stale_refresh_token_cleanup_failed");
      });

    deleteStaleVerificationTokens()
      .then((deleted) => {
        if (deleted > 0) {
          logger.info({ deleted }, "stale_verification_tokens_deleted");
        }
      })
      .catch((error) => {
        logger.warn({ err: error }, "stale_verification_token_cleanup_failed");
      });
  },
  24 * 60 * 60 * 1000,
);
refreshTokenCleanup.unref();

const server = app.listen(config.port, async () => {
  logger.info({ port: config.port, env: config.nodeEnv }, "server_started");

  const dbConnected = await testConnection();
  if (!dbConnected) {
    logger.error(
      "Failed to connect to the database. Check DATABASE_URL (Supabase pooler host) and network access.",
    );
  }
});

const shutdown = (signal: string) => {
  logger.info({ signal }, "server_shutting_down");
  clearInterval(refreshTokenCleanup);
  server.close(async () => {
    await closeDb().catch(() => undefined);
    process.exit(0);
  });
  // Do not hang forever if a connection is stuck.
  setTimeout(() => process.exit(1), 10_000).unref();
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("unhandledRejection", (reason) => {
  logger.error({ err: reason }, "unhandled_rejection");
});
process.on("uncaughtException", (error) => {
  logger.error({ err: error }, "uncaught_exception");
  process.exit(1);
});
