import crypto from "node:crypto";
import { config } from "../config";
import { logger } from "../logger";

interface ParsedSentryDsn {
  storeUrl: string;
  sentryKey: string;
}

const parseSentryDsn = (dsn: string): ParsedSentryDsn | null => {
  try {
    const url = new URL(dsn);
    const projectId = url.pathname.replace(/^\/+/, "");
    const sentryKey = url.username;
    if (!projectId || !sentryKey) return null;
    return {
      storeUrl: `${url.protocol}//${url.host}/api/${projectId}/store/`,
      sentryKey,
    };
  } catch {
    return null;
  }
};

const parsedDsn = config.sentryDsn ? parseSentryDsn(config.sentryDsn) : null;

/**
 * Lightweight optional Sentry reporter. Uses Sentry's HTTP Store API so we
 * do not carry heavy SDK overhead when SENTRY_DSN is unset, and never throws.
 */
export function captureException(
  error: unknown,
  context: Record<string, unknown> = {},
): void {
  if (!parsedDsn || config.isTest) return;

  try {
    const err =
      error instanceof Error
        ? error
        : new Error(typeof error === "string" ? error : "Unknown server error");

    const payload = {
      event_id: crypto.randomUUID().replace(/-/g, ""),
      timestamp: Math.floor(Date.now() / 1000),
      platform: "node",
      level: "error",
      environment: config.nodeEnv,
      exception: {
        values: [
          {
            type: err.name || "Error",
            value: err.message,
          },
        ],
      },
      extra: context,
    };

    void fetch(parsedDsn.storeUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Sentry-Auth": `Sentry sentry_version=7, sentry_key=${parsedDsn.sentryKey}, sentry_client=flashlearn-node/1.0`,
      },
      body: JSON.stringify(payload),
    }).catch((sendErr) => {
      logger.warn({ err: sendErr }, "sentry_report_failed");
    });
  } catch {
    // Monitoring must never break application error handling.
  }
}
