import dotenv from "dotenv";

dotenv.config();

import express, { NextFunction, Request, Response } from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import { randomUUID } from "node:crypto";
import { pinoHttp } from "pino-http";

import authRoutes from "../routes/auth.routes";
import deckRoutes from "../routes/deck.routes";
import cardRoutes from "../routes/card.routes";
import aiRoutes from "../routes/ai.routes";
import sessionRoutes from "../routes/session.routes";
import userRoutes from "../routes/user.routes";
import analyticsRoutes from "../routes/analytics.routes";
import cronRoutes from "../routes/cron.routes";
import { config, assertAuthConfig } from "../config";
import { logger } from "../logger";
import { db } from "../db/index";
import { globalLimiter } from "../middleware/rateLimit";
import { originGuard } from "../middleware/originGuard";

export const createApp = () => {
  assertAuthConfig();

  const app = express();

  // Render/Vercel put the app behind a reverse proxy; rate limiting and
  // `req.ip` need the real client IP.
  app.set("trust proxy", 1);
  app.disable("x-powered-by");

  app.use(
    helmet({
      // Cross-origin Vercel frontend fetches API resources cleanly.
      crossOriginResourcePolicy: { policy: "cross-origin" },
      // API responses are JSON; CSP belongs on the frontend HTML document.
      contentSecurityPolicy: false,
      hsts: config.isProd
        ? { maxAge: 31_536_000, includeSubDomains: true }
        : false,
    }),
  );

  app.use(
    pinoHttp({
      logger,
      genReqId: (req, res) => {
        const headerValue = req.headers["x-request-id"];
        const requestId =
          (Array.isArray(headerValue) ? headerValue[0] : headerValue) ||
          randomUUID();
        res.setHeader("x-request-id", requestId);
        return requestId;
      },
      customLogLevel: (_req, res, err) => {
        if (err || res.statusCode >= 500) return "error";
        if (res.statusCode >= 400) return "warn";
        return "info";
      },
      autoLogging: {
        ignore: (req) => req.url === "/api/health",
      },
    }),
  );

  // Health check runs before originGuard and globalLimiter so probes never get 429.
  app.get("/api/health", async (req, res) => {
    let dbUp = false;
    try {
      await db.query("SELECT 1");
      dbUp = true;
    } catch {
      dbUp = false;
    }

    return res.status(dbUp ? 200 : 503).json({
      ok: dbUp,
      db: dbUp ? "up" : "down",
      service: "FlashLearn API",
      time: new Date().toISOString(),
      requestId: (req as any).id,
    });
  });

  app.use(
    cors({
      origin: config.corsOrigins,
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization", "X-Request-Id"],
      exposedHeaders: ["X-Request-Id"],
      maxAge: 600,
    }),
  );

  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());

  // External cron schedulers call without browser Origin headers.
  app.use("/api/cron", cronRoutes);

  app.use(originGuard);
  app.use(globalLimiter);

  // Routes
  app.use("/api/auth", authRoutes);
  app.use("/api/users", userRoutes);
  app.use("/api/decks", deckRoutes);
  app.use("/api/cards", cardRoutes);
  app.use("/api/ai", aiRoutes);
  app.use("/api/sessions", sessionRoutes);
  app.use("/api/analytics", analyticsRoutes);

  app.get("/", (_req, res) => {
    res.json({ message: "Flashcard API is running" });
  });

  app.use((req: Request, res: Response) => {
    res.status(404).json({
      message: "Route not found",
      code: "NOT_FOUND",
      requestId: (req as any).id,
    });
  });

  // Central error handler: JSON parse errors and anything a controller
  // forwards via next(error).
  app.use((err: any, req: Request, res: Response, _next: NextFunction) => {
    const status = err?.status ?? err?.statusCode ?? 500;

    if (err?.type === "entity.parse.failed") {
      return res.status(400).json({
        message: "Invalid JSON body",
        code: "INVALID_JSON",
        requestId: (req as any).id,
      });
    }

    logger.error(
      { err, requestId: (req as any).id, path: req.path, method: req.method },
      "unhandled_request_error",
    );

    return res.status(status >= 400 && status < 600 ? status : 500).json({
      message: "Internal server error",
      code: "INTERNAL_ERROR",
      requestId: (req as any).id,
    });
  });

  return app;
};

export default createApp;
