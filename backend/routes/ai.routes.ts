import express from "express";
import { generateCards } from "../controllers/ai.controller";
import { authMiddleware } from "../middleware/auth";
import { aiLimiter } from "../middleware/rateLimit";
import { validateBody } from "../middleware/validate";
import { aiGenerateSchema } from "../shared/schemas";

const router = express.Router();

router.post(
  "/generate",
  authMiddleware,
  aiLimiter,
  validateBody(aiGenerateSchema),
  generateCards,
);

export default router;
