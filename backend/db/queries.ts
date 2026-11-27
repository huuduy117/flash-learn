import { db } from "./index";
import { logger } from "../logger";
import {
  calculateNextReview,
  normalizeCardState,
  ReviewRating,
} from "../services/srs.service";
import { CardMetadata, CardType, DeckType } from "../services/content.service";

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
      `SELECT id, name, email, password_hash, avatar, streak,
              email_verified_at, role, locale, created_at
         FROM users
        WHERE email = $1`,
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
      `SELECT id, name, email, avatar, streak, last_study_date,
              email_verified_at, role, locale,
              (password_hash IS NOT NULL) AS has_password,
              created_at
         FROM users
        WHERE id = $1`,
      [id],
    );
    return rows[0] ?? null;
  } catch (error) {
    return logAndRethrow("getUserById", error);
  }
};

export const getUserAuthById = async (id: number) => {
  try {
    const { rows } = await db.query(
      `SELECT id, name, email, password_hash, avatar, streak,
              email_verified_at, role, locale
         FROM users
        WHERE id = $1`,
      [id],
    );
    return rows[0] ?? null;
  } catch (error) {
    return logAndRethrow("getUserAuthById", error);
  }
};

export const updateUserProfile = async (id: number, name: string) => {
  try {
    const { rows } = await db.query(
      `UPDATE users
          SET name = $1
        WHERE id = $2
        RETURNING id, name, email, avatar, streak, email_verified_at, role, locale,
                  (password_hash IS NOT NULL) AS has_password`,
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
      `UPDATE users
          SET avatar = $1
        WHERE id = $2
        RETURNING id, name, email, avatar, streak, email_verified_at, role, locale,
                  (password_hash IS NOT NULL) AS has_password`,
      [avatarUrl, id],
    );
    return rows[0] ?? null;
  } catch (error) {
    return logAndRethrow("updateUserAvatar", error);
  }
};

export const markUserEmailVerified = async (userId: number) => {
  try {
    const { rows } = await db.query(
      `UPDATE users
          SET email_verified_at = COALESCE(email_verified_at, CURRENT_TIMESTAMP)
        WHERE id = $1
        RETURNING id, email_verified_at`,
      [userId],
    );
    return rows[0] ?? null;
  } catch (error) {
    return logAndRethrow("markUserEmailVerified", error);
  }
};

/**
 * Prevents OAuth pre-hijacking when a verified Google user signs in and an
 * unverified password account already exists for that email address.
 */
export const clearUnverifiedUserPassword = async (userId: number) => {
  try {
    const { rows } = await db.query(
      `UPDATE users
          SET password_hash = NULL,
              email_verified_at = CURRENT_TIMESTAMP
        WHERE id = $1 AND email_verified_at IS NULL
        RETURNING id`,
      [userId],
    );
    return rows[0] ?? null;
  } catch (error) {
    return logAndRethrow("clearUnverifiedUserPassword", error);
  }
};

export const updateUserPassword = async (
  userId: number,
  hashedPassword: string,
) => {
  try {
    const { rows } = await db.query(
      `UPDATE users
          SET password_hash = $1
        WHERE id = $2
        RETURNING id`,
      [hashedPassword, userId],
    );
    return rows[0] ?? null;
  } catch (error) {
    return logAndRethrow("updateUserPassword", error);
  }
};

export const createOAuthUser = async ({
  name,
  email,
  avatar,
  emailVerified,
}: {
  name: string;
  email: string;
  avatar?: string | null;
  emailVerified: boolean;
}) => {
  try {
    const { rows } = await db.query(
      `INSERT INTO users (name, email, password_hash, avatar, email_verified_at)
       VALUES ($1, $2, NULL, $3, $4)
       RETURNING id, name, email, avatar, streak, email_verified_at, role, locale`,
      [name, email, avatar ?? null, emailVerified ? new Date() : null],
    );
    return rows[0];
  } catch (error) {
    return logAndRethrow("createOAuthUser", error);
  }
};

export const findOAuthAccount = async (
  provider: string,
  providerAccountId: string,
) => {
  try {
    const { rows } = await db.query(
      `SELECT user_id, provider, provider_account_id
         FROM oauth_accounts
        WHERE provider = $1 AND provider_account_id = $2`,
      [provider, providerAccountId],
    );
    return rows[0] ?? null;
  } catch (error) {
    return logAndRethrow("findOAuthAccount", error);
  }
};

export const linkOAuthAccount = async (
  userId: number,
  provider: string,
  providerAccountId: string,
  providerEmail?: string | null,
) => {
  try {
    await db.query(
      `INSERT INTO oauth_accounts (user_id, provider, provider_account_id, provider_email)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (provider, provider_account_id) DO NOTHING`,
      [userId, provider, providerAccountId, providerEmail ?? null],
    );
  } catch (error) {
    return logAndRethrow("linkOAuthAccount", error);
  }
};

export const deleteUserById = async (id: number) => {
  try {
    const { rowCount } = await db.query("DELETE FROM users WHERE id = $1", [
      id,
    ]);
    return rowCount ?? 0;
  } catch (error) {
    return logAndRethrow("deleteUserById", error);
  }
};

// DECK QUERIES
export interface DeckExtras {
  deckType?: DeckType;
  sourceLang?: string | null;
  targetLang?: string | null;
  level?: string | null;
  tags?: string[];
  isPublic?: boolean;
}

export const createDeck = async (
  userId: number,
  name: string,
  topic: string,
  description?: string,
  color?: string,
  extras: DeckExtras = {},
) => {
  try {
    const { rows } = await db.query(
      `INSERT INTO decks (
         user_id, name, topic, description, color,
         deck_type, source_lang, target_lang, level, tags, is_public
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING id`,
      [
        userId,
        name,
        topic || null,
        description || null,
        color || null,
        extras.deckType ?? "knowledge",
        extras.sourceLang ?? null,
        extras.targetLang ?? null,
        extras.level ?? null,
        extras.tags ?? [],
        extras.isPublic ?? false,
      ],
    );
    return { insertId: rows[0].id, ...rows[0] };
  } catch (error) {
    return logAndRethrow("createDeck", error);
  }
};

export const getDecksByUserId = async (userId: number) => {
  try {
    const { rows } = await db.query(
      `SELECT d.*,
         COUNT(DISTINCT c.id) as "cardCount",
         COUNT(DISTINCT CASE
           WHEN c.id IS NOT NULL AND (c.next_review IS NULL OR c.next_review <= CURRENT_TIMESTAMP)
           THEN c.id
         END) as "dueCount",
         COUNT(DISTINCT CASE
           WHEN c.id IS NOT NULL AND c.state = 'new'
           THEN c.id
         END) as "newCount",
         COUNT(DISTINCT CASE
           WHEN c.id IS NOT NULL AND c.interval_days >= 21
           THEN c.id
         END) as "masteredCount",
         MAX(ss.created_at) as "lastStudied"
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
      `SELECT d.*,
         COUNT(DISTINCT c.id) as "cardCount",
         COUNT(DISTINCT CASE
           WHEN c.id IS NOT NULL AND (c.next_review IS NULL OR c.next_review <= CURRENT_TIMESTAMP)
           THEN c.id
         END) as "dueCount",
         COUNT(DISTINCT CASE
           WHEN c.id IS NOT NULL AND c.state = 'new'
           THEN c.id
         END) as "newCount",
         COUNT(DISTINCT CASE
           WHEN c.id IS NOT NULL AND c.interval_days >= 21
           THEN c.id
         END) as "masteredCount",
         MAX(ss.created_at) as "lastStudied"
       FROM decks d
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
  extras: DeckExtras = {},
) => {
  try {
    const { rowCount } = await db.query(
      `UPDATE decks SET
         name = $1,
         topic = $2,
         description = $3,
         color = $4,
         deck_type = COALESCE($5, deck_type),
         source_lang = $6,
         target_lang = $7,
         level = $8,
         tags = COALESCE($9, tags),
         is_public = COALESCE($10, is_public),
         updated_at = CURRENT_TIMESTAMP
       WHERE id = $11`,
      [
        name,
        topic || null,
        description || null,
        color || null,
        extras.deckType ?? null,
        extras.sourceLang ?? null,
        extras.targetLang ?? null,
        extras.level ?? null,
        extras.tags ?? null,
        typeof extras.isPublic === "boolean" ? extras.isPublic : null,
        id,
      ],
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
export interface CardExtras {
  cardType?: CardType;
  hint?: string | null;
  explanation?: string | null;
  imageUrl?: string | null;
  audioUrl?: string | null;
  metadata?: CardMetadata;
}

export const createCard = async (
  deckId: number,
  front: string,
  back: string,
  difficulty: string = "medium",
  extras: CardExtras = {},
) => {
  // New cards are due immediately (next_review = CURRENT_TIMESTAMP).
  try {
    const { rows } = await db.query(
      `INSERT INTO cards (
         deck_id, front, back, difficulty, ease_factor, repetitions, interval_days, next_review,
         card_type, hint, explanation, image_url, audio_url, metadata
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP, $8, $9, $10, $11, $12, $13::jsonb)
       RETURNING id`,
      [
        deckId,
        front,
        back,
        difficulty,
        2.5,
        0,
        0,
        extras.cardType ?? "basic",
        extras.hint ?? null,
        extras.explanation ?? null,
        extras.imageUrl ?? null,
        extras.audioUrl ?? null,
        JSON.stringify(extras.metadata ?? {}),
      ],
    );
    return { insertId: rows[0].id, ...rows[0] };
  } catch (error) {
    return logAndRethrow("createCard", error);
  }
};

export interface BulkCardInsertItem {
  front: string;
  back: string;
  difficulty?: string;
  extras?: CardExtras;
}

export const createCardsBulk = async (
  deckId: number,
  items: BulkCardInsertItem[],
) => {
  if (!items || items.length === 0) return [];
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const inserted: any[] = [];

    for (const item of items) {
      const extras = item.extras ?? {};
      const { rows } = await client.query(
        `INSERT INTO cards (
           deck_id, front, back, difficulty, ease_factor, repetitions, interval_days, next_review,
           card_type, hint, explanation, image_url, audio_url, metadata
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP, $8, $9, $10, $11, $12, $13::jsonb)
         RETURNING *`,
        [
          deckId,
          item.front,
          item.back,
          item.difficulty || "medium",
          2.5,
          0,
          0,
          extras.cardType ?? "basic",
          extras.hint ?? null,
          extras.explanation ?? null,
          extras.imageUrl ?? null,
          extras.audioUrl ?? null,
          JSON.stringify(extras.metadata ?? {}),
        ],
      );
      if (rows[0]) inserted.push(rows[0]);
    }

    await client.query("COMMIT");
    return inserted;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    return logAndRethrow("createCardsBulk", error);
  } finally {
    client.release();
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

export const getAllDueCardsByUserId = async (
  userId: number,
  limit: number = 100,
) => {
  try {
    const safeLimit = Math.min(Math.max(Math.floor(limit) || 100, 1), 200);
    const { rows } = await db.query(
      `SELECT c.*, d.name AS deck_name, d.deck_type, d.source_lang, d.target_lang
       FROM cards c
       INNER JOIN decks d ON c.deck_id = d.id
       WHERE d.user_id = $1
         AND (c.next_review IS NULL OR c.next_review <= CURRENT_TIMESTAMP)
       ORDER BY c.next_review ASC NULLS FIRST, c.id ASC
       LIMIT $2`,
      [userId, safeLimit],
    );
    return rows || [];
  } catch (error) {
    return logAndRethrow("getAllDueCardsByUserId", error);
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
  extras?: CardExtras,
) => {
  try {
    if (!extras) {
      const { rowCount } = await db.query(
        `UPDATE cards SET front = $1, back = $2, difficulty = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $4`,
        [front, back, difficulty || "medium", id],
      );
      return rowCount;
    }

    const { rowCount } = await db.query(
      `UPDATE cards SET
         front = $1,
         back = $2,
         difficulty = $3,
         card_type = COALESCE($4, card_type),
         hint = $5,
         explanation = $6,
         image_url = $7,
         audio_url = $8,
         metadata = COALESCE($9::jsonb, metadata),
         updated_at = CURRENT_TIMESTAMP
       WHERE id = $10`,
      [
        front,
        back,
        difficulty || "medium",
        extras.cardType ?? null,
        extras.hint ?? null,
        extras.explanation ?? null,
        extras.imageUrl ?? null,
        extras.audioUrl ?? null,
        extras.metadata ? JSON.stringify(extras.metadata) : null,
        id,
      ],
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
  rating: ReviewRating;
  difficulty: string;
  repetitions: number;
  easeFactor: number;
  intervalDays: number;
  lapses: number;
  state: string;
  nextReview: Date;
}

export interface ReviewCardUpdateInput {
  userId: number;
  rating?: ReviewRating;
  difficulty?: string;
  responseTimeMs?: number | null;
}

export const updateCardReview = async (
  cardId: number,
  input: ReviewCardUpdateInput,
): Promise<ReviewResult> => {
  const client = await db.connect();
  try {
    await client.query("BEGIN");

    const {
      rows: [card],
    } = await client.query(
      "SELECT deck_id, repetitions, ease_factor, interval_days, lapses, state FROM cards WHERE id = $1 FOR UPDATE",
      [cardId],
    );

    if (!card) throw notFoundError("Card not found");

    const repetitions = Number(card.repetitions) || 0;
    const easeBefore = Number(card.ease_factor) || 2.5;
    const previousInterval = Number(card.interval_days) || 0;
    const currentLapses = Number(card.lapses) || 0;
    const currentState = normalizeCardState(card.state);

    let loggedRating: ReviewRating;
    let outDifficulty: string;
    let newRepetitions: number;
    let easeFactor: number;
    let intervalDays: number;
    let lapses: number;
    let state: string;
    let nextReviewSql: string;
    let nextReviewParam: Date | number;

    if (input.rating) {
      const schedule = calculateNextReview(
        {
          repetitions,
          easeFactor: easeBefore,
          intervalDays: previousInterval,
          lapses: currentLapses,
          state: currentState,
        },
        input.rating,
      );
      loggedRating = schedule.rating;
      outDifficulty = schedule.difficulty;
      newRepetitions = schedule.repetitions;
      easeFactor = schedule.easeFactor;
      intervalDays = schedule.intervalDays;
      lapses = schedule.lapses;
      state = schedule.state;
      nextReviewSql = "$7";
      nextReviewParam = schedule.nextReview;
    } else {
      const QUALITY_MAP: Record<string, number> = {
        hard: 2,
        medium: 4,
        easy: 5,
      };
      const LEGACY_RATING_MAP: Record<string, ReviewRating> = {
        hard: "again",
        medium: "good",
        easy: "easy",
      };
      const diff = input.difficulty ?? "";
      const quality = QUALITY_MAP[diff];

      if (quality === undefined) {
        throw Object.assign(new Error("Invalid difficulty"), {
          code: "INVALID_DIFFICULTY",
        });
      }

      if (quality < 3) {
        newRepetitions = 0;
        intervalDays = 1;
        lapses =
          currentState === "review" || repetitions > 0
            ? currentLapses + 1
            : currentLapses;
        state =
          currentState === "review" || repetitions > 0
            ? "relearning"
            : "learning";
      } else {
        newRepetitions = repetitions + 1;
        if (newRepetitions === 1) intervalDays = 1;
        else if (newRepetitions === 2) intervalDays = 6;
        else intervalDays = Math.max(1, Math.round(previousInterval * easeBefore));
        lapses = currentLapses;
        state = newRepetitions >= 2 ? "review" : "learning";
      }

      easeFactor =
        easeBefore + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
      if (!Number.isFinite(easeFactor)) easeFactor = 2.5;
      easeFactor = Math.max(1.3, Math.round(easeFactor * 100) / 100);

      loggedRating = LEGACY_RATING_MAP[diff] ?? "good";
      outDifficulty = diff;
      nextReviewSql = "CURRENT_TIMESTAMP + ($7::double precision * INTERVAL '1 day')";
      nextReviewParam = intervalDays;
    }

    const {
      rows: [updated],
    } = await client.query(
      `UPDATE cards
          SET difficulty = $1,
              repetitions = $2,
              ease_factor = $3,
              interval_days = $4,
              lapses = $5,
              state = $6,
              last_reviewed_at = CURRENT_TIMESTAMP,
              next_review = ${nextReviewSql},
              updated_at = CURRENT_TIMESTAMP
        WHERE id = $8
        RETURNING next_review`,
      [
        outDifficulty,
        newRepetitions,
        easeFactor,
        intervalDays,
        lapses,
        state,
        nextReviewParam,
        cardId,
      ],
    );

    await client.query(
      `INSERT INTO review_logs
         (user_id, card_id, deck_id, rating, interval_days, ease_factor, response_time_ms)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        input.userId,
        cardId,
        card.deck_id,
        loggedRating,
        intervalDays,
        easeFactor,
        input.responseTimeMs ?? null,
      ],
    );

    await client.query("COMMIT");

    logger.debug(
      {
        cardId,
        rating: loggedRating,
        difficulty: outDifficulty,
        repetitions: newRepetitions,
        easeFactor,
        intervalDays,
      },
      "card_review_scheduled",
    );

    return {
      rating: loggedRating,
      difficulty: outDifficulty,
      repetitions: newRepetitions,
      easeFactor,
      intervalDays,
      lapses,
      state,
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
      `SELECT
         COUNT(c.id) as "totalCards",
         COUNT(CASE
           WHEN c.next_review IS NULL OR c.next_review <= CURRENT_TIMESTAMP
           THEN 1
         END) as "totalDueCards"
       FROM cards c
       INNER JOIN decks d ON c.deck_id = d.id
       WHERE d.user_id = $1`,
      [userId],
    );
    const totalCards = Number(cardCountRows[0]?.totalCards ?? 0);
    const totalDueCards = Number(cardCountRows[0]?.totalDueCards ?? 0);

    const { rows: reviewTodayRows } = await db.query(
      `SELECT COUNT(*) as "reviewsToday"
       FROM review_logs
       WHERE user_id = $1 AND reviewed_at::date = CURRENT_DATE`,
      [userId],
    );
    const reviewsToday = Number(reviewTodayRows[0]?.reviewsToday ?? 0);

    const { rows: sessionTodayRows } = await db.query(
      `SELECT COUNT(*) as "sessionsToday"
       FROM study_sessions
       WHERE user_id = $1 AND created_at::date = CURRENT_DATE`,
      [userId],
    );
    const sessionsToday = Number(sessionTodayRows[0]?.sessionsToday ?? 0);

    const studiedToday = reviewsToday > 0 ? reviewsToday : sessionsToday;

    const { rows: dateRows } = await db.query(
      `SELECT DISTINCT study_date
       FROM (
         SELECT TO_CHAR(created_at, 'YYYY-MM-DD') as study_date
         FROM study_sessions
         WHERE user_id = $1
           AND created_at >= (CURRENT_DATE - INTERVAL '30 days')
         UNION
         SELECT TO_CHAR(reviewed_at, 'YYYY-MM-DD') as study_date
         FROM review_logs
         WHERE user_id = $1
           AND reviewed_at >= (CURRENT_DATE - INTERVAL '30 days')
       ) dates
       ORDER BY study_date DESC`,
      [userId],
    );
    const studyDates = dateRows.map((r) => r.study_date as string);

    return {
      streak: user?.streak ?? 0,
      lastStudyDate: user?.last_study_date ?? null,
      totalCards,
      totalDueCards,
      studiedToday,
      studyDates,
    };
  } catch (error) {
    return logAndRethrow("getStudyStats", error);
  }
};

// ─── AI USAGE LOGS & LEARNING PATHS (PHASE 3) ─────────────────────────────────

export const logAiUsage = async (entry: {
  userId: number;
  action: string;
  model?: string | null;
  promptTokens?: number | null;
  completionTokens?: number | null;
  durationMs?: number | null;
}) => {
  try {
    await db.query(
      `INSERT INTO ai_usage_logs
         (user_id, action, model, prompt_tokens, completion_tokens, duration_ms)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        entry.userId,
        entry.action,
        entry.model ?? null,
        entry.promptTokens ?? null,
        entry.completionTokens ?? null,
        entry.durationMs ?? null,
      ],
    );
  } catch (error) {
    logger.warn({ err: error, action: entry.action }, "ai_usage_log_skipped");
  }
};

export interface SavedLearningPathModule {
  title: string;
  topic: string;
  description: string;
  objectives: string[];
  deckId: number;
  cardCount: number;
}

export const createLearningPath = async (input: {
  userId: number;
  title: string;
  goal: string;
  track: DeckType;
  sourceLang?: string | null;
  targetLang?: string | null;
  level?: string | null;
  overview?: string | null;
  modules: SavedLearningPathModule[];
}) => {
  try {
    const { rows } = await db.query(
      `INSERT INTO learning_paths
         (user_id, title, goal, track, source_lang, target_lang, level, overview, modules)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb)
       RETURNING *`,
      [
        input.userId,
        input.title,
        input.goal,
        input.track,
        input.sourceLang ?? null,
        input.targetLang ?? null,
        input.level ?? null,
        input.overview ?? null,
        JSON.stringify(input.modules ?? []),
      ],
    );
    return rows[0];
  } catch (error) {
    return logAndRethrow("createLearningPath", error);
  }
};

export const getLearningPathsByUserId = async (userId: number) => {
  try {
    const { rows } = await db.query(
      `SELECT * FROM learning_paths
       WHERE user_id = $1
       ORDER BY created_at DESC, id DESC`,
      [userId],
    );
    return rows || [];
  } catch (error) {
    return logAndRethrow("getLearningPathsByUserId", error);
  }
};

export const deleteLearningPath = async (id: number, userId: number) => {
  try {
    const { rowCount } = await db.query(
      "DELETE FROM learning_paths WHERE id = $1 AND user_id = $2",
      [id, userId],
    );
    return rowCount ?? 0;
  } catch (error) {
    return logAndRethrow("deleteLearningPath", error);
  }
};
