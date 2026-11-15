import { db } from "./index";
import { logger } from "../logger";

/**
 * Every query logs the original error and re-throws it unchanged. Wrapping it
 * in a generic "Database query failed" used to hide pg error codes/details,
 * which made production incidents (e.g. an unreachable DB host) very hard to
 * debug.
 */
const logAndRethrow = (operation: string, error: unknown): never => {
  logger.error({ err: error, operation }, "db_query_failed");
  throw error;
};

const notFoundError = (message: string) =>
  Object.assign(new Error(message), { code: "NOT_FOUND" });

// USER QUERIES
export const createUser = async (
  name: string,
  email: string,
  hashedPassword: string,
) => {
  try {
    const { rows } = await db.query(
      "INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id",
      [name, email, hashedPassword],
    );
    return { insertId: rows[0].id, ...rows[0] };
  } catch (error) {
    return logAndRethrow("createUser", error);
  }
};

export const getUserByEmail = async (email: string) => {
  try {
    if (!email || typeof email !== "string") {
      throw new Error("Invalid email format");
    }
    const { rows } = await db.query(
      "SELECT id, name, email, password_hash, created_at FROM users WHERE email = $1",
      [email],
    );
    return rows[0] ?? null;
  } catch (error) {
    return logAndRethrow("getUserByEmail", error);
  }
};

export const getUserById = async (id: number) => {
  try {
    const { rows } = await db.query(
      "SELECT id, name, email, avatar, streak, last_study_date, created_at FROM users WHERE id = $1",
      [id],
    );
    return rows[0] ?? null;
  } catch (error) {
    return logAndRethrow("getUserById", error);
  }
};

export const updateUserProfile = async (id: number, name: string) => {
  try {
    const { rows } = await db.query(
      "UPDATE users SET name = $1 WHERE id = $2 RETURNING id, name, email, avatar, streak",
      [name, id],
    );
    return rows[0] ?? null;
  } catch (error) {
    return logAndRethrow("updateUserProfile", error);
  }
};

export const updateUserAvatar = async (id: number, avatarUrl: string) => {
  try {
    const { rows } = await db.query(
      "UPDATE users SET avatar = $1 WHERE id = $2 RETURNING id, name, email, avatar, streak",
      [avatarUrl, id],
    );
    return rows[0] ?? null;
  } catch (error) {
    return logAndRethrow("updateUserAvatar", error);
  }
};

// DECK QUERIES
export const createDeck = async (
  userId: number,
  name: string,
  topic: string,
  description?: string,
  color?: string,
) => {
  try {
    const { rows } = await db.query(
      "INSERT INTO decks (user_id, name, topic, description, color) VALUES ($1, $2, $3, $4, $5) RETURNING id",
      [userId, name, topic || null, description || null, color || null],
    );
    return { insertId: rows[0].id, ...rows[0] };
  } catch (error) {
    return logAndRethrow("createDeck", error);
  }
};

export const getDecksByUserId = async (userId: number) => {
  try {
    const { rows } = await db.query(
      `SELECT d.*, COUNT(DISTINCT c.id) as "cardCount", MAX(ss.created_at) as "lastStudied"
       FROM decks d
       LEFT JOIN cards c ON d.id = c.deck_id
       LEFT JOIN study_sessions ss ON d.id = ss.deck_id
       WHERE d.user_id = $1
       GROUP BY d.id
       ORDER BY d.id DESC`,
      [userId],
    );
    return rows || [];
  } catch (error) {
    return logAndRethrow("getDecksByUserId", error);
  }
};

export const getDeckById = async (id: number) => {
  try {
    const { rows } = await db.query(
      `SELECT d.*, COUNT(DISTINCT c.id) as "cardCount", MAX(ss.created_at) as "lastStudied" FROM decks d
       LEFT JOIN cards c ON d.id = c.deck_id
       LEFT JOIN study_sessions ss ON d.id = ss.deck_id
       WHERE d.id = $1
       GROUP BY d.id`,
      [id],
    );
    return rows[0] ?? null;
  } catch (error) {
    return logAndRethrow("getDeckById", error);
  }
};

export const updateDeck = async (
  id: number,
  name: string,
  topic: string,
  description?: string,
  color?: string,
) => {
  try {
    const { rowCount } = await db.query(
      "UPDATE decks SET name = $1, topic = $2, description = $3, color = $4 WHERE id = $5",
      [name, topic || null, description || null, color || null, id],
    );
    return rowCount;
  } catch (error) {
    return logAndRethrow("updateDeck", error);
  }
};

export const deleteDeck = async (id: number) => {
  try {
    const { rowCount } = await db.query("DELETE FROM decks WHERE id = $1", [id]);
    return rowCount;
  } catch (error) {
    return logAndRethrow("deleteDeck", error);
  }
};

// CARD QUERIES
export const createCard = async (
  deckId: number,
  front: string,
  back: string,
  difficulty: string = "medium",
) => {
  // New cards are due immediately (next_review = now). Scheduling is done by
  // the database clock to avoid client/server timezone drift.
  try {
    const { rows } = await db.query(
      `INSERT INTO cards
         (deck_id, front, back, difficulty, ease_factor, repetitions, interval_days, next_review)
       VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP)
       RETURNING id`,
      [deckId, front, back, difficulty, 2.5, 0, 0],
    );
    return { insertId: rows[0].id, ...rows[0] };
  } catch (error) {
    return logAndRethrow("createCard", error);
  }
};

export const getCardsByDeckId = async (deckId: number) => {
  try {
    const { rows } = await db.query(
      "SELECT * FROM cards WHERE deck_id = $1 ORDER BY id DESC",
      [deckId],
    );
    return rows || [];
  } catch (error) {
    return logAndRethrow("getCardsByDeckId", error);
  }
};

export const getDueCardsByDeckId = async (deckId: number) => {
  try {
    const { rows } = await db.query(
      "SELECT * FROM cards WHERE deck_id = $1 AND (next_review IS NULL OR next_review <= CURRENT_TIMESTAMP) ORDER BY next_review ASC NULLS FIRST",
      [deckId],
    );
    return rows || [];
  } catch (error) {
    return logAndRethrow("getDueCardsByDeckId", error);
  }
};

export const getCardById = async (id: number) => {
  try {
    const { rows } = await db.query("SELECT * FROM cards WHERE id = $1", [id]);
    return rows[0] ?? null;
  } catch (error) {
    return logAndRethrow("getCardById", error);
  }
};

export const updateCard = async (
  id: number,
  front: string,
  back: string,
  difficulty?: string,
) => {
  try {
    const { rowCount } = await db.query(
      `UPDATE cards SET front = $1, back = $2, difficulty = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $4`,
      [front, back, difficulty || "medium", id],
    );
    return rowCount;
  } catch (error) {
    return logAndRethrow("updateCard", error);
  }
};

export const deleteCard = async (id: number) => {
  try {
    const { rowCount } = await db.query("DELETE FROM cards WHERE id = $1", [id]);
    return rowCount;
  } catch (error) {
    return logAndRethrow("deleteCard", error);
  }
};

export interface ReviewResult {
  difficulty: string;
  repetitions: number;
  easeFactor: number;
  intervalDays: number;
  nextReview: Date;
}

/**
 * Exact SM-2.
 *
 * The previous implementation guessed the previous interval from the
 * repetition count, which compounds error after the 3rd review. We now persist
 * `interval_days` so the schedule is reproducible:
 *
 *   EF' = EF + (0.1 - (5-q) * (0.08 + (5-q) * 0.02)),  EF >= 1.3
 *   q < 3  -> repetitions = 0, interval = 1 (relearn)
 *   n = 1  -> interval = 1
 *   n = 2  -> interval = 6
 *   n > 2  -> interval = round(previousInterval * EF')
 */
export const updateCardReview = async (
  cardId: number,
  difficulty: string,
): Promise<ReviewResult> => {
  const QUALITY_MAP: Record<string, number> = { hard: 2, medium: 4, easy: 5 };
  const quality = QUALITY_MAP[difficulty];

  if (quality === undefined) {
    throw Object.assign(new Error("Invalid difficulty"), {
      code: "INVALID_DIFFICULTY",
    });
  }

  const client = await db.connect();
  try {
    await client.query("BEGIN");

    const {
      rows: [card],
    } = await client.query(
      "SELECT repetitions, ease_factor, interval_days FROM cards WHERE id = $1 FOR UPDATE",
      [cardId],
    );

    if (!card) throw notFoundError("Card not found");

    const repetitions = Number(card.repetitions) || 0;
    const easeBefore = Number(card.ease_factor) || 2.5;
    const previousInterval = Number(card.interval_days) || 0;

    let newRepetitions: number;
    let intervalDays: number;

    if (quality < 3) {
      newRepetitions = 0;
      intervalDays = 1;
    } else {
      newRepetitions = repetitions + 1;
      if (newRepetitions === 1) intervalDays = 1;
      else if (newRepetitions === 2) intervalDays = 6;
      // Classic SM-2: the new interval uses the ease factor from BEFORE this
      // review, then the ease factor is updated for the next one.
      else intervalDays = Math.max(1, Math.round(previousInterval * easeBefore));
    }

    let easeFactor =
      easeBefore + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
    if (!Number.isFinite(easeFactor)) easeFactor = 2.5;
    easeFactor = Math.max(1.3, Math.round(easeFactor * 100) / 100);

    const {
      rows: [updated],
    } = await client.query(
      `UPDATE cards
          SET difficulty = $1,
              repetitions = $2,
              ease_factor = $3,
              interval_days = $4,
              next_review = CURRENT_TIMESTAMP + ($4::int * INTERVAL '1 day'),
              updated_at = CURRENT_TIMESTAMP
        WHERE id = $5
        RETURNING next_review`,
      [difficulty, newRepetitions, easeFactor, intervalDays, cardId],
    );

    await client.query("COMMIT");

    logger.debug(
      {
        cardId,
        difficulty,
        quality,
        repetitions: newRepetitions,
        easeFactor,
        intervalDays,
      },
      "card_review_scheduled",
    );

    return {
      difficulty,
      repetitions: newRepetitions,
      easeFactor,
      intervalDays,
      nextReview: updated.next_review as Date,
    };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    logger.error({ err: error, cardId }, "updateCardReview_failed");
    throw error;
  } finally {
    client.release();
  }
};

// ─── STUDY SESSION QUERIES ────────────────────────────────────────────────────

export const createStudySession = async (
  userId: number,
  deckId: number,
  correctAnswers: number,
  totalCards: number,
) => {
  try {
    const { rows } = await db.query(
      "INSERT INTO study_sessions (user_id, deck_id, correct_answers, total_cards) VALUES ($1, $2, $3, $4) RETURNING id",
      [userId, deckId, correctAnswers, totalCards],
    );
    logger.debug(
      { userId, deckId, correctAnswers, totalCards },
      "study_session_created",
    );
    return { insertId: rows[0].id, ...rows[0] };
  } catch (error) {
    return logAndRethrow("createStudySession", error);
  }
};

export const updateUserStreak = async (userId: number) => {
  try {
    const { rows } = await db.query(
      `SELECT
         streak,
         last_study_date,
         (CURRENT_DATE - last_study_date::date) AS days_diff
       FROM users
       WHERE id = $1`,
      [userId],
    );

    const user = rows[0];
    if (!user) throw notFoundError("User not found");

    const daysDiff: number | null = user.days_diff;
    const currentStreak: number = user.streak ?? 0;

    if (daysDiff === 0) {
      logger.debug({ userId, streak: currentStreak }, "streak_unchanged");
      return { streak: currentStreak, changed: false };
    }

    const newStreak = daysDiff === 1 ? currentStreak + 1 : 1;

    await db.query(
      "UPDATE users SET streak = $1, last_study_date = CURRENT_DATE WHERE id = $2",
      [newStreak, userId],
    );

    logger.info(
      { userId, previous: currentStreak, streak: newStreak, daysDiff },
      "streak_updated",
    );

    return { streak: newStreak, changed: true };
  } catch (error) {
    return logAndRethrow("updateUserStreak", error);
  }
};

export const getStudyStats = async (userId: number) => {
  try {
    const { rows: userRows } = await db.query(
      "SELECT streak, last_study_date FROM users WHERE id = $1",
      [userId],
    );
    const user = userRows[0];

    const { rows: cardCountRows } = await db.query(
      `SELECT COUNT(c.id) as "totalCards"
       FROM cards c
       INNER JOIN decks d ON c.deck_id = d.id
       WHERE d.user_id = $1`,
      [userId],
    );
    const totalCards = Number(cardCountRows[0]?.totalCards ?? 0);

    const { rows: todayRows } = await db.query(
      `SELECT COUNT(*) as "studiedToday"
       FROM study_sessions
       WHERE user_id = $1 AND created_at::date = CURRENT_DATE`,
      [userId],
    );
    const studiedToday = Number(todayRows[0]?.studiedToday ?? 0);

    const { rows: dateRows } = await db.query(
      `SELECT DISTINCT TO_CHAR(created_at, 'YYYY-MM-DD') as study_date
       FROM study_sessions
       WHERE user_id = $1
         AND created_at >= (CURRENT_DATE - INTERVAL '30 days')
       ORDER BY study_date DESC`,
      [userId],
    );
    const studyDates = dateRows.map((r) => r.study_date as string);

    return {
      streak: user?.streak ?? 0,
      lastStudyDate: user?.last_study_date ?? null,
      totalCards,
      studiedToday,
      studyDates,
    };
  } catch (error) {
    return logAndRethrow("getStudyStats", error);
  }
};
