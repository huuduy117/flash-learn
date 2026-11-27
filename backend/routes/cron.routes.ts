import crypto from "node:crypto";
import express, { Request, Response } from "express";
import { config } from "../config";
import { logger } from "../logger";
import { runStudyRemindersJob } from "../services/reminder.service";

const router = express.Router();

const secretsMatch = (provided: string, expected: string): boolean => {
  const hashA = crypto.createHash("sha256").update(provided).digest();
  const hashB = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(hashA, hashB);
};

router.post("/reminders", async (req: Request, res: Response) => {
  if (!config.cronSecret) {
    return res.status(503).json({
      message: "CRON_SECRET is not configured",
      code: "CRON_NOT_CONFIGURED",
    });
  }

  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const headerSecret =
    typeof req.headers["x-cron-secret"] === "string"
      ? req.headers["x-cron-secret"].trim()
      : "";
  const provided = bearerToken || headerSecret;

  if (!provided || !secretsMatch(provided, config.cronSecret)) {
    return res.status(401).json({
      message: "Unauthorized cron trigger",
      code: "INVALID_CRON_SECRET",
    });
  }

  try {
    const summary = await runStudyRemindersJob();
    logger.info(summary, "cron_reminders_completed");
    return res.json({
      message: "Reminder run finished",
      ...summary,
    });
  } catch (error) {
    logger.error({ err: error }, "cron_reminders_failed");
    return res.status(500).json({
      message: "Failed to run reminders job",
      code: "CRON_REMINDERS_FAILED",
    });
  }
});

export default router;
