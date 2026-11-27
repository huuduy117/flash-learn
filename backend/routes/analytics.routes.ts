import express from "express";
import { authMiddleware } from "../middleware/auth";
import { getAnalyticsOverviewController } from "../controllers/analytics.controller";

const router = express.Router();

router.get("/overview", authMiddleware, getAnalyticsOverviewController);

export default router;
