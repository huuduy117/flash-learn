import { Response } from "express";
import { AuthRequest } from "../middleware/auth";
import { getAnalyticsOverview } from "../db/queries";
import { logger } from "../logger";

export const getAnalyticsOverviewController = async (
  req: AuthRequest,
  res: Response,
) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const overview = await getAnalyticsOverview(userId);
    return res.json(overview);
  } catch (error) {
    logger.error(
      { err: error, userId: req.userId },
      "analytics_overview_failed",
    );
    return res.status(500).json({
      message: "Failed to load learning analytics",
      code: "ANALYTICS_FAILED",
    });
  }
};
