import pino from "pino";
import { config } from "./config";

/**
 * Structured JSON logs by default (friendly for Render/Datadog/etc).
 * Set LOG_PRETTY=true locally for human-readable output.
 */
export const logger = pino({
  level: config.logLevel,
  base: { service: "flashlearn-api", env: config.nodeEnv },
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "res.headers['set-cookie']",
      "password",
      "*.password",
      "*.password_hash",
    ],
    censor: "[redacted]",
  },
  transport: config.logPretty
    ? {
        target: "pino-pretty",
        options: { colorize: true, translateTime: "SYS:HH:MM:ss.l" },
      }
    : undefined,
});
