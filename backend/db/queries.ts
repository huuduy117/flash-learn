import { db } from "./index";
import { logger } from "../logger";
import {
  calculateNextReview,
  normalizeCardState,
  ReviewRating,
} from "../services/srs.service";
import { CardMetadata, CardType, DeckType } from "../services/content.service";
import {
  buildDailySeries,
  buildForecastSeries,
  calculateStreakUpdate,
} from "../services/analytics.service";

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

const USER_PROFILE_COLUMNS = `
  id, name, email, avatar, streak, last_study_date,
  email_verified_at, role, locale,
  onboarding_completed_at, daily_goal, streak_freezes, last_freeze_used_at,
  email_reminders_enabled, reminder_hour, timezone,
  (password_hash IS NOT NULL) AS has_password,
  created_at
`;

export const getUserByEmail = async (email: string) => {
  try {
    if (!email || typeof email !== "string") {
      throw new Error("Invalid email format");
    }
    const { rows } = await db.query(
      `SELECT password_hash, ${USER_PROFILE_COLUMNS}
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
      `SELECT ${USER_PROFILE_COLUMNS}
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
      `SELECT password_hash, ${USER_PROFILE_COLUMNS}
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
        RETURNING ${USER_PROFILE_COLUMNS}`,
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
        RETURNING ${USER_PROFILE_COLUMNS}`,
      [avatarUrl, id],
    );
    return rows[0] ?? null;
  } catch (error) {
    return logAndRethrow("updateUserAvatar", error);
  }
};

export const updateUserPreferences = async (
  userId: number,
  prefs: {
    dailyGoal?: number;
    emailRemindersEnabled?: boolean;
    reminderHour?: number;
    timezone?: string;
  },
) => {
  try {
    const { rows } = await db.query(
      `UPDATE users
          SET daily_goal = COALESCE($1, daily_goal),
              email_reminders_enabled = COALESCE($2, email_reminders_enabled),
              reminder_hour = COALESCE($3, reminder_hour),
              timezone = COALESCE($4, timezone)
        WHERE id = $5
        RETURNING ${USER_PROFILE_COLUMNS}`,
      [
        prefs.dailyGoal ?? null,
        prefs.emailRemindersEnabled ?? null,
        prefs.reminderHour ?? null,
        prefs.timezone ?? null,
        userId,
      ],
    );
    return rows[0] ?? null;
  } catch (error) {
    return logAndRethrow("updateUserPreferences", error);
  }
};

export const markOnboardingCompleted = async (
  userId: number,
  dailyGoal?: number,
) => {
  try {
    const { rows } = await db.query(
      `UPDATE users
          SET onboarding_completed_at = COALESCE(onboarding_completed_at, CURRENT_TIMESTAMP),
              daily_goal = COALESCE($1, daily_goal)
        WHERE id = $2
        RETURNING ${USER_PROFILE_COLUMNS}`,
      [dailyGoal ?? null, userId],
    );
    return rows[0] ?? null;
  } catch (error) {
    return logAndRethrow("markOnboardingCompleted", error);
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
  cardType?: CardExtras["cardType"];
  hint?: CardExtras["hint"];
  explanation?: CardExtras["explanation"];
  imageUrl?: CardExtras["imageUrl"];
  audioUrl?: CardExtras["audioUrl"];
  metadata?: CardExtras["metadata"];
  extras?: CardExtras;
}

export const normalizeBulkCardItem = (item: BulkCardInsertItem) => {
  const extras = item.extras ?? {};
  const metadata = extras.metadata ?? item.metadata ?? {};
  return {
    front: item.front,
    back: item.back,
    difficulty: item.difficulty || "medium",
    cardType: extras.cardType ?? item.cardType ?? "basic",
    hint: extras.hint ?? item.hint ?? null,
    explanation: extras.explanation ?? item.explanation ?? null,
    imageUrl: extras.imageUrl ?? item.imageUrl ?? null,
    audioUrl: extras.audioUrl ?? item.audioUrl ?? null,
    metadata: JSON.stringify(metadata),
  };
};

const BULK_INSERT_BATCH_SIZE = 100;

export const createCardsBulk = async (
  deckId: number,
  items: BulkCardInsertItem[],
) => {
  if (!items || items.length === 0) return [];
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const inserted: any[] = [];

    for (
      let offset = 0;
      offset < items.length;
      offset += BULK_INSERT_BATCH_SIZE
    ) {
      const batch = items.slice(offset, offset + BULK_INSERT_BATCH_SIZE);
      const values: unknown[] = [];
      const placeholders: string[] = [];

      batch.forEach((rawItem, idx) => {
        const item = normalizeBulkCardItem(rawItem);
        const base = idx * 10;
        placeholders.push(
          `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, 2.5, 0, 0, CURRENT_TIMESTAMP, $${base + 5}, $${base + 6}, $${base + 7}, $${base + 8}, $${base + 9}, $${base + 10}::jsonb)`,
        );
        values.push(
          deckId,
          item.front,
          item.back,
          item.difficulty,
          item.cardType,
          item.hint,
          item.explanation,
          item.imageUrl,
          item.audioUrl,
          item.metadata,
        );
      });

      const { rows } = await client.query(
        `INSERT INTO cards (
           deck_id, front, back, difficulty, ease_factor, repetitions, interval_days, next_review,
           card_type, hint, explanation, image_url, audio_url, metadata
         )
         VALUES ${placeholders.join(", ")}
         RETURNING *`,
        values,
      );
      inserted.push(...rows);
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
         streak_freezes,
         (CURRENT_DATE - last_study_date::date) AS days_diff
       FROM users
       WHERE id = $1`,
      [userId],
    );

    const user = rows[0];
    if (!user) throw notFoundError("User not found");

    const outcome = calculateStreakUpdate({
      currentStreak: user.streak ?? 0,
      daysDiff: user.days_diff,
      streakFreezes: user.streak_freezes ?? 0,
    });

    if (!outcome.changed) {
      logger.debug({ userId, streak: outcome.streak }, "streak_unchanged");
      return {
        streak: outcome.streak,
        changed: false,
        freezeUsed: false,
        streakFreezes: outcome.remainingFreezes,
      };
    }

    if (outcome.freezeUsed) {
      await db.query(
        `UPDATE users
            SET streak = $1,
                streak_freezes = $2,
                last_freeze_used_at = (CURRENT_DATE - INTERVAL '1 day')::date,
                last_study_date = CURRENT_DATE
          WHERE id = $3`,
        [outcome.streak, outcome.remainingFreezes, userId],
      );
    } else {
      await db.query(
        "UPDATE users SET streak = $1, last_study_date = CURRENT_DATE WHERE id = $2",
        [outcome.streak, userId],
      );
    }

    logger.info(
      {
        userId,
        previous: user.streak ?? 0,
        streak: outcome.streak,
        daysDiff: user.days_diff,
        freezeUsed: outcome.freezeUsed,
      },
      "streak_updated",
    );

    return {
      streak: outcome.streak,
      changed: true,
      freezeUsed: outcome.freezeUsed,
      streakFreezes: outcome.remainingFreezes,
    };
  } catch (error) {
    return logAndRethrow("updateUserStreak", error);
  }
};

export const getStudyStats = async (userId: number) => {
  try {
    const { rows: userRows } = await db.query(
      `SELECT streak, last_study_date, daily_goal, streak_freezes, last_freeze_used_at
         FROM users
        WHERE id = $1`,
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
    const dailyGoal = Number(user?.daily_goal ?? 20);
    const streakFreezes = Number(user?.streak_freezes ?? 0);
    const goalProgress =
      dailyGoal > 0
        ? Math.min(100, Math.round((studiedToday / dailyGoal) * 100))
        : 0;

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
      dailyGoal,
      goalProgress,
      streakFreezes,
      lastFreezeUsedAt: user?.last_freeze_used_at
        ? String(user.last_freeze_used_at).slice(0, 10)
        : null,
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

// ─── ANALYTICS & FULL ACCOUNT EXPORT (MILESTONE 3) ────────────────────────────

export const getFullUserExport = async (userId: number) => {
  try {
    const user = await getUserById(userId);
    if (!user) throw notFoundError("User not found");

    const { rows: deckRows } = await db.query(
      `SELECT id, name, topic, description, deck_type, source_lang, target_lang,
              level, tags, is_public, created_at, updated_at
         FROM decks
        WHERE user_id = $1
        ORDER BY id ASC`,
      [userId],
    );

    const { rows: cardRows } = await db.query(
      `SELECT c.id, c.deck_id, c.front, c.back, c.card_type, c.hint, c.explanation,
              c.image_url, c.audio_url, c.metadata, c.difficulty, c.repetitions,
              c.ease_factor, c.interval_days, c.lapses, c.state, c.last_reviewed_at,
              c.next_review, c.created_at
         FROM cards c
         INNER JOIN decks d ON d.id = c.deck_id
        WHERE d.user_id = $1
        ORDER BY c.deck_id ASC, c.id ASC`,
      [userId],
    );

    const cardsByDeck = new Map<number, any[]>();
    for (const c of cardRows) {
      const list = cardsByDeck.get(c.deck_id) ?? [];
      list.push({
        front: c.front,
        back: c.back,
        cardType: c.card_type ?? "basic",
        difficulty: c.difficulty ?? "medium",
        hint: c.hint ?? null,
        explanation: c.explanation ?? null,
        imageUrl: c.image_url ?? null,
        audioUrl: c.audio_url ?? null,
        metadata: c.metadata ?? {},
        repetitions: c.repetitions,
        easeFactor: Number(c.ease_factor),
        intervalDays: Number(c.interval_days),
        lapses: c.lapses,
        state: c.state,
        nextReview: c.next_review,
      });
      cardsByDeck.set(c.deck_id, list);
    }

    return {
      exportedAt: new Date().toISOString(),
      user: {
        name: user.name,
        email: user.email,
        streak: user.streak ?? 0,
        dailyGoal: Number(user.daily_goal ?? 20),
        timezone: user.timezone ?? "UTC",
      },
      decks: deckRows.map((d: any) => ({
        name: d.name,
        topic: d.topic ?? "",
        description: d.description ?? "",
        deckType: d.deck_type ?? "knowledge",
        sourceLang: d.source_lang ?? null,
        targetLang: d.target_lang ?? null,
        level: d.level ?? null,
        tags: d.tags ?? [],
        cards: cardsByDeck.get(d.id) ?? [],
      })),
    };
  } catch (error) {
    return logAndRethrow("getFullUserExport", error);
  }
};

export const getAnalyticsOverview = async (userId: number) => {
  try {
    const { rows: userRows } = await db.query(
      `SELECT streak, daily_goal, streak_freezes, last_freeze_used_at
         FROM users
        WHERE id = $1`,
      [userId],
    );
    const user = userRows[0];

    const { rows: summaryRows } = await db.query(
      `SELECT
         COUNT(*)::int AS "totalReviews30d",
         COUNT(CASE WHEN reviewed_at >= CURRENT_DATE - INTERVAL '6 days' THEN 1 END)::int AS "totalReviews7d",
         COUNT(CASE WHEN reviewed_at::date = CURRENT_DATE THEN 1 END)::int AS "studiedToday",
         COUNT(CASE WHEN rating != 'again' THEN 1 END)::int AS "passed30d",
         COUNT(CASE WHEN reviewed_at >= CURRENT_DATE - INTERVAL '6 days' AND rating != 'again' THEN 1 END)::int AS "passed7d",
         ROUND(AVG(response_time_ms) FILTER (WHERE response_time_ms IS NOT NULL))::int AS "avgResponseTimeMs"
       FROM review_logs
      WHERE user_id = $1
        AND reviewed_at >= CURRENT_DATE - INTERVAL '29 days'`,
      [userId],
    );
    const sumRow = summaryRows[0] ?? {};
    const total30 = Number(sumRow.totalReviews30d ?? 0);
    const total7 = Number(sumRow.totalReviews7d ?? 0);
    const passed30 = Number(sumRow.passed30d ?? 0);
    const passed7 = Number(sumRow.passed7d ?? 0);

    const { rows: stateRows } = await db.query(
      `SELECT
         COUNT(*)::int AS "totalCards",
         COUNT(CASE WHEN c.next_review IS NULL OR c.next_review <= CURRENT_TIMESTAMP THEN 1 END)::int AS "dueNow",
         COUNT(CASE WHEN c.state = 'new' THEN 1 END)::int AS "newCount",
         COUNT(CASE WHEN c.state = 'learning' THEN 1 END)::int AS "learningCount",
         COUNT(CASE WHEN c.state = 'review' THEN 1 END)::int AS "reviewCount",
         COUNT(CASE WHEN c.state = 'relearning' THEN 1 END)::int AS "relearningCount"
       FROM cards c
       INNER JOIN decks d ON c.deck_id = d.id
      WHERE d.user_id = $1`,
      [userId],
    );
    const stateRow = stateRows[0] ?? {};

    const { rows: dailyRows } = await db.query(
      `SELECT TO_CHAR(reviewed_at, 'YYYY-MM-DD') AS date,
              COUNT(*)::int AS count,
              COUNT(CASE WHEN rating != 'again' THEN 1 END)::int AS passed
         FROM review_logs
        WHERE user_id = $1
          AND reviewed_at >= CURRENT_DATE - INTERVAL '29 days'
        GROUP BY 1
        ORDER BY 1 ASC`,
      [userId],
    );

    const { rows: forecastRows } = await db.query(
      `SELECT CASE
                WHEN c.next_review IS NULL OR c.next_review::date <= CURRENT_DATE
                  THEN TO_CHAR(CURRENT_DATE, 'YYYY-MM-DD')
                ELSE TO_CHAR(c.next_review::date, 'YYYY-MM-DD')
              END AS date,
              COUNT(*)::int AS count
         FROM cards c
         INNER JOIN decks d ON c.deck_id = d.id
        WHERE d.user_id = $1
          AND (c.next_review IS NULL OR c.next_review::date <= CURRENT_DATE + INTERVAL '13 days')
        GROUP BY 1
        ORDER BY 1 ASC`,
      [userId],
    );

    const { rows: heatmapRows } = await db.query(
      `SELECT TO_CHAR(reviewed_at, 'YYYY-MM-DD') AS date,
              COUNT(*)::int AS count
         FROM review_logs
        WHERE user_id = $1
          AND reviewed_at >= CURRENT_DATE - INTERVAL '364 days'
        GROUP BY 1
        ORDER BY 1 ASC`,
      [userId],
    );

    const { rows: weakestDecks } = await db.query(
      `SELECT d.id,
              d.name,
              d.topic,
              d.deck_type AS "deckType",
              COUNT(c.id)::int AS "totalCards",
              COUNT(CASE WHEN c.next_review IS NULL OR c.next_review <= CURRENT_TIMESTAMP THEN 1 END)::int AS "dueCount",
              COALESCE(SUM(c.lapses), 0)::int AS lapses,
              ROUND(AVG(c.ease_factor)::numeric, 2)::float AS "avgEase"
         FROM decks d
         INNER JOIN cards c ON c.deck_id = d.id
        WHERE d.user_id = $1
        GROUP BY d.id
        ORDER BY "dueCount" DESC, lapses DESC, "avgEase" ASC
        LIMIT 6`,
      [userId],
    );

    const dailyGoal = Number(user?.daily_goal ?? 20);
    const studiedToday = Number(sumRow.studiedToday ?? 0);

    return {
      summary: {
        streak: Number(user?.streak ?? 0),
        dailyGoal,
        studiedToday,
        goalProgress:
          dailyGoal > 0
            ? Math.min(100, Math.round((studiedToday / dailyGoal) * 100))
            : 0,
        streakFreezes: Number(user?.streak_freezes ?? 0),
        lastFreezeUsedAt: user?.last_freeze_used_at
          ? String(user.last_freeze_used_at).slice(0, 10)
          : null,
        totalCards: Number(stateRow.totalCards ?? 0),
        dueNow: Number(stateRow.dueNow ?? 0),
        totalReviews7d: total7,
        totalReviews30d: total30,
        retention7d: total7 > 0 ? Math.round((passed7 / total7) * 1000) / 10 : null,
        retention30d:
          total30 > 0 ? Math.round((passed30 / total30) * 1000) / 10 : null,
        avgResponseTimeMs:
          sumRow.avgResponseTimeMs != null
            ? Number(sumRow.avgResponseTimeMs)
            : null,
      },
      dailyReviews: buildDailySeries(dailyRows, 30),
      dueForecast: buildForecastSeries(forecastRows, 14),
      cardStates: {
        new: Number(stateRow.newCount ?? 0),
        learning: Number(stateRow.learningCount ?? 0),
        review: Number(stateRow.reviewCount ?? 0),
        relearning: Number(stateRow.relearningCount ?? 0),
      },
      heatmap: buildDailySeries(heatmapRows, 365).map(({ date, count }) => ({
        date,
        count,
      })),
      weakestDecks: weakestDecks.map((d: any) => ({
        id: d.id,
        name: d.name,
        topic: d.topic ?? "",
        deckType: d.deckType ?? "knowledge",
        totalCards: Number(d.totalCards ?? 0),
        dueCount: Number(d.dueCount ?? 0),
        lapses: Number(d.lapses ?? 0),
        avgEase: Number(d.avgEase ?? 2.5),
      })),
    };
  } catch (error) {
    return logAndRethrow("getAnalyticsOverview", error);
  }
};
