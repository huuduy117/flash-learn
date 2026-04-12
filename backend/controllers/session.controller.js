import { createStudySession, updateUserStreak, getStudyStats, getDeckById, } from "../db/queries";
/**
 * POST /api/sessions
 * Body: { deckId: number, correctAnswers: number, totalCards: number }
 *
 * Creates a study_sessions record and updates the user's streak.
 */
export const createSessionController = async (req, res) => {
    try {
        const userId = req.userId;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        const { deckId, correctAnswers, totalCards } = req.body;
        if (!deckId || totalCards == null || correctAnswers == null) {
            return res
                .status(400)
                .json({ message: "Missing fields: deckId, correctAnswers, totalCards" });
        }
        const parsedDeckId = parseInt(deckId);
        const parsedCorrect = parseInt(correctAnswers);
        const parsedTotal = parseInt(totalCards);
        if (isNaN(parsedDeckId) ||
            isNaN(parsedCorrect) ||
            isNaN(parsedTotal) ||
            parsedTotal <= 0) {
            return res.status(400).json({ message: "Invalid numeric values" });
        }
        // Verify deck ownership
        const deck = await getDeckById(parsedDeckId);
        if (!deck || deck.user_id !== userId) {
            return res.status(403).json({ message: "Forbidden" });
        }
        // 1. Save the study session
        const sessionResult = await createStudySession(userId, parsedDeckId, parsedCorrect, parsedTotal);
        const sessionId = sessionResult.insertId;
        // 2. Update streak (idempotent — safe to call even if already studied today)
        const { streak } = await updateUserStreak(userId);
        console.log(`[Session] Saved session #${sessionId} for user ${userId}, new streak: ${streak}`);
        return res.status(201).json({
            message: "Study session saved successfully",
            session: {
                id: sessionId,
                userId,
                deckId: parsedDeckId,
                correctAnswers: parsedCorrect,
                totalCards: parsedTotal,
            },
            streak,
        });
    }
    catch (error) {
        console.error("Create session error:", error);
        return res
            .status(500)
            .json({ message: "Failed to save session", error: error.message });
    }
};
/**
 * GET /api/sessions/stats
 *
 * Returns aggregated stats:
 *  - streak, totalCards, studiedToday, studyDates (last 30 days)
 */
export const getStatsController = async (req, res) => {
    try {
        const userId = req.userId;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        const stats = await getStudyStats(userId);
        return res.json({
            message: "Stats retrieved successfully",
            stats,
        });
    }
    catch (error) {
        console.error("Get stats error:", error);
        return res
            .status(500)
            .json({ message: "Failed to get stats", error: error.message });
    }
};
//# sourceMappingURL=session.controller.js.map