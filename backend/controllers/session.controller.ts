import { Response } from "express";
import { AuthRequest } from "../middleware/auth";
import {
  createStudySession,
  updateUserStreak,
  getStudyStats,
  getDeckById,
} from "../db/queries";
import { logger } from "../logger";
import type { CreateSessionInput } from "../shared/schemas";

/**
 * POST /api/sessions
 * Body: { deckId: number, correctAnswers: number, totalCards: number }
 *
 * Creates a study_sessions record and updates the user's streak.
 */
export const createSessionController = async (
  req: AuthRequest,
  res: Response,
) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const { deckId, correctAnswers, totalCards } =
      req.body as CreateSessionInput;

    const deck = await getDeckById(deckId);
    if (!deck || deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden", code: "FORBIDDEN" });
    }

    const sessionResult = await createStudySession(
      userId,
      deckId,
      correctAnswers,
      totalCards,
    );

    const { streak } = await updateUserStreak(userId);

    logger.info(
      {
        userId,
        deckId,
        sessionId: sessionResult.insertId,
        correctAnswers,
        totalCards,
        streak,
      },
      "study_session_saved",
    );

    return res.status(201).json({
      message: "Study session saved successfully",
      session: {
        id: sessionResult.insertId,
        userId,
        deckId,
        correctAnswers,
        totalCards,
      },
      streak,
    });
  } catch (error) {
    logger.error({ err: error, userId: req.userId }, "create_session_failed");
    return res.status(500).json({
      message: "Failed to save session",
      code: "CREATE_SESSION_FAILED",
    });
  }
};

/**
 * GET /api/sessions/stats
 *
 * Returns aggregated stats:
 *  - streak, totalCards, studiedToday, studyDates (last 30 days)
 */
export const getStatsController = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const stats = await getStudyStats(userId);

    return res.json({
      message: "Stats retrieved successfully",
      stats,
    });
  } catch (error) {
    logger.error({ err: error, userId: req.userId }, "get_stats_failed");
    return res
      .status(500)
      .json({ message: "Failed to get stats", code: "GET_STATS_FAILED" });
  }
};
