import express from "express";
import {
  createSessionController,
  getStatsController,
} from "../controllers/session.controller";
import { authMiddleware } from "../middleware/auth";
import { validateBody } from "../middleware/validate";
import { createSessionSchema } from "../shared/schemas";

const router = express.Router();

// POST /api/sessions — save a completed study session + update streak
router.post(
  "/",
  authMiddleware,
  validateBody(createSessionSchema),
  createSessionController,
);

// GET /api/sessions/stats — get streak, totalCards, studiedToday, studyDates
router.get("/stats", authMiddleware, getStatsController);

export default router;
