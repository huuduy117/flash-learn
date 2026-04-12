import express from "express";
import { createSessionController, getStatsController, } from "../controllers/session.controller";
import { authMiddleware } from "../middleware/auth";
const router = express.Router();
// POST /api/sessions — save a completed study session + update streak
router.post("/", authMiddleware, createSessionController);
// GET /api/sessions/stats — get streak, totalCards, studiedToday, studyDates
router.get("/stats", authMiddleware, getStatsController);
export default router;
//# sourceMappingURL=session.routes.js.map