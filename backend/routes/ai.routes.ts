import express from "express";
import { generateCards } from "../controllers/ai.controller";
import { authMiddleware } from "../middleware/auth";
import { createRateLimiter } from "../middleware/rate-limit";

const router = express.Router();

const aiRateLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 10,
  message: "Too many AI requests. Please wait a minute and try again.",
});

router.post("/generate", authMiddleware, aiRateLimiter, generateCards);

export default router;
