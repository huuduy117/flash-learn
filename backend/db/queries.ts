import { db } from "./index";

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
    console.error("Error creating deck:", error);
    throw new Error("Database query failed");
  }
};

export const getDecksByUserId = async (userId: number) => {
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
};

export const getDeckById = async (id: number) => {
  const { rows } = await db.query(
    `SELECT d.*, COUNT(DISTINCT c.id) as "cardCount", MAX(ss.created_at) as "lastStudied" FROM decks d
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
) => {
  const { rowCount } = await db.query(
    "UPDATE decks SET name = $1, topic = $2, description = $3, color = $4 WHERE id = $5",
    [name, topic || null, description || null, color || null, id],
  );
  return rowCount;
};

export const deleteDeck = async (id: number) => {
  const { rowCount } = await db.query("DELETE FROM decks WHERE id = $1", [id]);
  return rowCount;
};

// CARD QUERIES
export const createCard = async (
  deckId: number,
  front: string,
  back: string,
  difficulty: string = "medium",
) => {
  const { rows } = await db.query(
    "INSERT INTO cards (deck_id, front, back, difficulty) VALUES ($1, $2, $3, $4) RETURNING id",
    [deckId, front, back, difficulty],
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

export const getCardById = async (id: number) => {
  const { rows } = await db.query("SELECT * FROM cards WHERE id = $1", [id]);
  return rows[0] ?? null;
};

export const updateCard = async (
  id: number,
  front: string,
  back: string,
  difficulty?: string,
) => {
  const { rowCount } = await db.query(
    `UPDATE cards SET front = $1, back = $2, difficulty = $3 WHERE id = $4`,
    [front, back, difficulty || "medium", id],
  );
  return rowCount;
};

export const deleteCard = async (id: number) => {
  const { rowCount } = await db.query("DELETE FROM cards WHERE id = $1", [id]);
  return rowCount;
};

export const updateCardReview = async (cardId: number, difficulty: string) => {
  const { rowCount } = await db.query(
    `UPDATE cards SET difficulty = $1, repetitions = repetitions + 1 WHERE id = $2`,
    [difficulty, cardId],
  );
  return rowCount;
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
};
