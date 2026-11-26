import { db } from "./index";
import {
  calculateNextReview,
  normalizeCardState,
  ReviewRating,
} from "../services/srs.service";
import { CardMetadata, CardType, DeckType } from "../services/content.service";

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
    console.error("Error creating user:", error);
    throw new Error("Database query failed");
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
    console.error("Error fetching user by email:", error);
    throw new Error("Database query failed");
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
    console.error("Error fetching user by id:", error);
    throw new Error("Database query failed");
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
    console.error("Error updating user profile:", error);
    throw new Error("Database query failed");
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
    console.error("Error updating user avatar:", error);
    throw new Error("Database query failed");
  }
};

export const deleteUserById = async (id: number) => {
  try {
    const { rowCount } = await db.query("DELETE FROM users WHERE id = $1", [
      id,
    ]);
    return rowCount ?? 0;
  } catch (error) {
    console.error("Error deleting user:", error);
    throw new Error("Database query failed");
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
    console.error("Error creating deck:", error);
    throw new Error("Database query failed");
  }
};

export const getDecksByUserId = async (userId: number) => {
  const { rows } = await db.query(
    `SELECT d.*,
       COUNT(DISTINCT c.id) as "cardCount",
       COUNT(DISTINCT CASE
         WHEN c.id IS NOT NULL AND (c.repetitions = 0 OR c.next_review IS NULL OR c.next_review <= CURRENT_TIMESTAMP)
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
};

export const getDeckById = async (id: number) => {
  const { rows } = await db.query(
    `SELECT d.*,
       COUNT(DISTINCT c.id) as "cardCount",
       COUNT(DISTINCT CASE
         WHEN c.id IS NOT NULL AND (c.repetitions = 0 OR c.next_review IS NULL OR c.next_review <= CURRENT_TIMESTAMP)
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
};

export const updateDeck = async (
  id: number,
  name: string,
  topic: string,
  description?: string,
  color?: string,
  extras: DeckExtras = {},
) => {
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
};

export const deleteDeck = async (id: number) => {
  const { rowCount } = await db.query("DELETE FROM decks WHERE id = $1", [id]);
  return rowCount;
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
  // Due immediately: cards just created (manually or via AI) must be
  // studyable right away, not queued for tomorrow.
  const nextReview = new Date();

  const { rows } = await db.query(
    `INSERT INTO cards (
       deck_id, front, back, difficulty, ease_factor, next_review,
       card_type, hint, explanation, image_url, audio_url, metadata
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb)
     RETURNING id`,
    [
      deckId,
      front,
      back,
      difficulty,
      2.5,
      nextReview,
      extras.cardType ?? "basic",
      extras.hint ?? null,
      extras.explanation ?? null,
      extras.imageUrl ?? null,
      extras.audioUrl ?? null,
      JSON.stringify(extras.metadata ?? {}),
    ],
  );
  return { insertId: rows[0].id, ...rows[0] };
};

export const getCardsByDeckId = async (deckId: number) => {
  const { rows } = await db.query(
    "SELECT * FROM cards WHERE deck_id = $1 ORDER BY id DESC",
    [deckId],
  );
  return rows || [];
};

export const getDueCardsByDeckId = async (deckId: number) => {
  const { rows } = await db.query(
    // Never-studied cards (repetitions = 0) are always due — this also
    // covers the milliseconds gap between card creation and the due query,
    // so brand-new cards are instantly studyable.
    `SELECT * FROM cards
     WHERE deck_id = $1
       AND (repetitions = 0 OR next_review IS NULL OR next_review <= CURRENT_TIMESTAMP)
     ORDER BY next_review ASC NULLS FIRST`,
    [deckId],
  );
  return rows || [];
};

export const getAllDueCardsByUserId = async (
  userId: number,
  limit: number = 100,
) => {
  const safeLimit = Math.min(Math.max(Math.floor(limit) || 100, 1), 200);
  const { rows } = await db.query(
    `SELECT c.*, d.name AS deck_name, d.deck_type, d.source_lang, d.target_lang
     FROM cards c
     INNER JOIN decks d ON c.deck_id = d.id
     WHERE d.user_id = $1
       AND (c.repetitions = 0 OR c.next_review IS NULL OR c.next_review <= CURRENT_TIMESTAMP)
     ORDER BY c.next_review ASC NULLS FIRST, c.id ASC
     LIMIT $2`,
    [userId, safeLimit],
  );
  return rows || [];
};

export const getCardById = async (id: number) => {
  const { rows } = await db.query("SELECT * FROM cards WHERE id = $1", [id]);
  return rows[0] ?? null;
};

export const updateCard = async (
  id: number,
  front: string,
  back: string,
  difficulty?: string,
  extras?: CardExtras,
) => {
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
};

export const deleteCard = async (id: number) => {
  const { rowCount } = await db.query("DELETE FROM cards WHERE id = $1", [id]);
  return rowCount;
};

export const updateCardReview = async (
  cardId: number,
  userId: number,
  rating: ReviewRating,
  responseTimeMs: number | null = null,
) => {
  const {
    rows: [card],
  } = await db.query(
    "SELECT deck_id, repetitions, ease_factor, interval_days, lapses, state FROM cards WHERE id = $1",
    [cardId],
  );

  if (!card) {
    throw new Error("Card not found");
  }

  const schedule = calculateNextReview(
    {
      repetitions: Number(card.repetitions) || 0,
      easeFactor: Number(card.ease_factor) || 2.5,
      intervalDays: Number(card.interval_days) || 0,
      lapses: Number(card.lapses) || 0,
      state: normalizeCardState(card.state),
    },
    rating,
  );

  await db.query(
    `UPDATE cards SET
       difficulty = $1,
       repetitions = $2,
       ease_factor = $3,
       interval_days = $4,
       lapses = $5,
       state = $6,
       last_reviewed_at = CURRENT_TIMESTAMP,
       next_review = $7,
       updated_at = CURRENT_TIMESTAMP
     WHERE id = $8`,
    [
      schedule.difficulty,
      schedule.repetitions,
      schedule.easeFactor,
      schedule.intervalDays,
      schedule.lapses,
      schedule.state,
      schedule.nextReview,
      cardId,
    ],
  );

  await db.query(
    `INSERT INTO review_logs
       (user_id, card_id, deck_id, rating, interval_days, ease_factor, response_time_ms)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      userId,
      cardId,
      card.deck_id,
      schedule.rating,
      schedule.intervalDays,
      schedule.easeFactor,
      responseTimeMs,
    ],
  );

  return schedule;
};

// ─── STUDY SESSION QUERIES ────────────────────────────────────────────────────

export const createStudySession = async (
  userId: number,
  deckId: number,
  correctAnswers: number,
  totalCards: number,
) => {
  console.log(
    `[Session] Creating: user=${userId} deck=${deckId} correct=${correctAnswers}/${totalCards}`,
  );
  const { rows } = await db.query(
    "INSERT INTO study_sessions (user_id, deck_id, correct_answers, total_cards) VALUES ($1, $2, $3, $4) RETURNING id",
    [userId, deckId, correctAnswers, totalCards],
  );
  return { insertId: rows[0].id, ...rows[0] };
};

export const updateUserStreak = async (userId: number) => {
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
  if (!user) throw new Error("User not found");

  const daysDiff: number | null = user.days_diff;
  const currentStreak: number = user.streak ?? 0;

  if (daysDiff === 0) {
    console.log(
      `[Streak] User ${userId}: already studied today. streak stays at ${currentStreak}`,
    );
    return { streak: currentStreak, changed: false };
  }

  let newStreak: number;

  if (daysDiff === 1) {
    newStreak = currentStreak + 1;
    console.log(
      `[Streak] User ${userId}: consecutive day! ${currentStreak} → ${newStreak}`,
    );
  } else {
    newStreak = 1;
    console.log(
      `[Streak] User ${userId}: reset (days_diff=${daysDiff ?? "null"}) → 1`,
    );
  }

  await db.query(
    "UPDATE users SET streak = $1, last_study_date = CURRENT_DATE WHERE id = $2",
    [newStreak, userId],
  );

  return { streak: newStreak, changed: true };
};

export const getStudyStats = async (userId: number) => {
  const { rows: userRows } = await db.query(
    "SELECT streak, last_study_date FROM users WHERE id = $1",
    [userId],
  );
  const user = userRows[0];

  const { rows: cardCountRows } = await db.query(
    `SELECT
       COUNT(c.id) as "totalCards",
       COUNT(CASE
         WHEN c.repetitions = 0 OR c.next_review IS NULL OR c.next_review <= CURRENT_TIMESTAMP
         THEN 1
       END) as "totalDueCards"
     FROM cards c
     INNER JOIN decks d ON c.deck_id = d.id
     WHERE d.user_id = $1`,
    [userId],
  );
  const totalCards = Number(cardCountRows[0]?.totalCards ?? 0);
  const totalDueCards = Number(cardCountRows[0]?.totalDueCards ?? 0);

  const { rows: todayRows } = await db.query(
    `SELECT COUNT(*) as "studiedToday"
     FROM review_logs
     WHERE user_id = $1 AND reviewed_at::date = CURRENT_DATE`,
    [userId],
  );
  const studiedToday = Number(todayRows[0]?.studiedToday ?? 0);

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
};
