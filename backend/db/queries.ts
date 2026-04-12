import { db } from "./index";

// USER QUERIES
export const createUser = async (
  name: string,
  email: string,
  hashedPassword: string,
) => {
  try {
    const [result] = await db.execute(
      "INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)",
      [name, email, hashedPassword],
    );
    return result;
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
    const [rows] = await db.execute(
      "SELECT id, name, email, password_hash, created_at FROM users WHERE email = ?",
      [email],
    );
    return (rows as any[])[0] ?? null;
  } catch (error) {
    console.error("Error fetching user by email:", error);
    throw new Error("Database query failed");
  }
};

export const getUserById = async (id: number) => {
  try {
    const [rows] = await db.execute(
      "SELECT id, name, email, streak, last_study_date, created_at FROM users WHERE id = ?",
      [id],
    );
    return (rows as any[])[0] ?? null;
  } catch (error) {
    console.error("Error fetching user by id:", error);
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
    const [result] = await db.execute(
      "INSERT INTO decks (user_id, name, topic, description, color) VALUES (?, ?, ?, ?, ?)",
      [userId, name, topic || null, description || null, color || null],
    );
    return result;
  } catch (error) {
    console.error("Error creating deck:", error);
    throw new Error("Database query failed");
  }
};

export const getDecksByUserId = async (userId: number) => {
  const [rows] = await db.execute(
    `SELECT d.*, COUNT(DISTINCT c.id) as cardCount, MAX(ss.created_at) as lastStudied
     FROM decks d
     LEFT JOIN cards c ON d.id = c.deck_id
     LEFT JOIN study_sessions ss ON d.id = ss.deck_id
     WHERE d.user_id = ?
     GROUP BY d.id
     ORDER BY d.id DESC`,
    [userId],
  );
  return rows || [];
};

export const getDeckById = async (id: number) => {
  const [rows] = await db.execute(
    `SELECT d.*, COUNT(DISTINCT c.id) as cardCount, MAX(ss.created_at) as lastStudied FROM decks d
     LEFT JOIN cards c ON d.id = c.deck_id
     LEFT JOIN study_sessions ss ON d.id = ss.deck_id
     WHERE d.id = ?
     GROUP BY d.id`,
    [id],
  );
  return (rows as any[])[0] ?? null;
};

export const updateDeck = async (
  id: number,
  name: string,
  topic: string,
  description?: string,
  color?: string,
) => {
  const [result] = await db.execute(
    "UPDATE decks SET name = ?, topic = ?, description = ?, color = ? WHERE id = ?",
    [name, topic || null, description || null, color || null, id],
  );
  return result;
};

export const deleteDeck = async (id: number) => {
  const [result] = await db.execute("DELETE FROM decks WHERE id = ?", [id]);
  return result;
};

// CARD QUERIES
export const createCard = async (
  deckId: number,
  front: string,
  back: string,
  difficulty: string = "medium",
) => {
  const [result] = await db.execute(
    "INSERT INTO cards (deck_id, front, back, difficulty) VALUES (?, ?, ?, ?)",
    [deckId, front, back, difficulty],
  );
  return result;
};

export const getCardsByDeckId = async (deckId: number) => {
  const [rows] = await db.execute(
    "SELECT * FROM cards WHERE deck_id = ? ORDER BY id DESC",
    [deckId],
  );
  return rows || [];
};

export const getCardById = async (id: number) => {
  const [rows] = await db.execute("SELECT * FROM cards WHERE id = ?", [id]);
  return (rows as any[])[0] ?? null;
};

export const updateCard = async (
  id: number,
  front: string,
  back: string,
  difficulty?: string,
) => {
  const [result] = await db.execute(
    `UPDATE cards SET front = ?, back = ?, difficulty = ? WHERE id = ?`,
    [front, back, difficulty || "medium", id],
  );
  return result;
};

export const deleteCard = async (id: number) => {
  const [result] = await db.execute("DELETE FROM cards WHERE id = ?", [id]);
  return result;
};

export const updateCardReview = async (cardId: number, difficulty: string) => {
  const [result] = await db.execute(
    `UPDATE cards SET difficulty = ?, repetitions = repetitions + 1 WHERE id = ?`,
    [difficulty, cardId],
  );
  return result;
};

// ─── STUDY SESSION QUERIES ────────────────────────────────────────────────────

/**
 * Insert a completed study session record.
 */
export const createStudySession = async (
  userId: number,
  deckId: number,
  correctAnswers: number,
  totalCards: number,
) => {
  console.log(
    `[Session] Creating: user=${userId} deck=${deckId} correct=${correctAnswers}/${totalCards}`,
  );
  const [result] = await db.execute(
    "INSERT INTO study_sessions (user_id, deck_id, correct_answers, total_cards) VALUES (?, ?, ?, ?)",
    [userId, deckId, correctAnswers, totalCards],
  );
  return result;
};

/**
 * Update user streak and last_study_date.
 * Called ONCE per study session completion — NOT once per deck in a loop.
 *
 * ─── ROOT CAUSE of the "streak +1 per deck" bug ──────────────────────────────
 * Previous code converted MySQL DATE → JS Date → ISO string:
 *   new Date(user.last_study_date).toISOString().slice(0, 10)
 * mysql2 returns DATE columns as UTC-midnight Date objects.
 * In UTC+7, "2026-04-10" stored in MySQL came back as "2026-04-09T17:00:00Z",
 * so .toISOString().slice(0,10) → "2026-04-09" (yesterday!).
 * Every call saw last_study_date as "yesterday" → always incremented streak.
 *
 * ─── FIX ─────────────────────────────────────────────────────────────────────
 * All date comparison is done inside MySQL using DATEDIFF(CURDATE(), last_study_date):
 *  - days_diff == 0        → studied today already → NO CHANGE (idempotent)
 *  - days_diff == 1        → consecutive day       → streak += 1
 *  - days_diff IS NULL     → first ever session    → streak  = 1
 *  - days_diff > 1         → skipped day(s)        → streak  = 1 (reset)
 *
 * CURDATE() uses the MySQL server's timezone consistently.
 */
export const updateUserStreak = async (userId: number) => {
  const [rows] = await db.execute(
    `SELECT
       streak,
       last_study_date,
       DATEDIFF(CURDATE(), last_study_date) AS days_diff
     FROM users
     WHERE id = ?`,
    [userId],
  );

  const user = (rows as any[])[0];
  if (!user) throw new Error("User not found");

  const daysDiff: number | null = user.days_diff; // null when last_study_date IS NULL
  const currentStreak: number = user.streak ?? 0;

  // Already studied today → idempotent guard (prevents +1 per deck completion)
  if (daysDiff === 0) {
    console.log(
      `[Streak] User ${userId}: already studied today. streak stays at ${currentStreak}`,
    );
    return { streak: currentStreak, changed: false };
  }

  let newStreak: number;

  if (daysDiff === 1) {
    // Consecutive day
    newStreak = currentStreak + 1;
    console.log(
      `[Streak] User ${userId}: consecutive day! ${currentStreak} → ${newStreak}`,
    );
  } else {
    // null (first ever session) OR skipped ≥ 1 day → reset to 1
    newStreak = 1;
    console.log(
      `[Streak] User ${userId}: reset (days_diff=${daysDiff ?? "null"}) → 1`,
    );
  }

  // Use CURDATE() in UPDATE for consistency with MySQL server timezone
  await db.execute(
    "UPDATE users SET streak = ?, last_study_date = CURDATE() WHERE id = ?",
    [newStreak, userId],
  );

  return { streak: newStreak, changed: true };
};

/**
 * Aggregated study stats for a user:
 *  - streak, totalCards, studiedToday, studyDates (last 30 days)
 *
 * All "today" comparisons use MySQL CURDATE() — no JS Date conversion.
 * studyDates uses DATE_FORMAT → plain "YYYY-MM-DD" strings to avoid
 * timezone issues when reading back in the frontend.
 */
export const getStudyStats = async (userId: number) => {
  // 1. Streak from users table
  const [userRows] = await db.execute(
    "SELECT streak, last_study_date FROM users WHERE id = ?",
    [userId],
  );
  const user = (userRows as any[])[0];

  // 2. Total cards across all user decks
  const [cardCountRows] = await db.execute(
    `SELECT COUNT(c.id) as totalCards
     FROM cards c
     INNER JOIN decks d ON c.deck_id = d.id
     WHERE d.user_id = ?`,
    [userId],
  );
  const totalCards = Number((cardCountRows as any[])[0]?.totalCards ?? 0);

  // 3. Sessions completed today — CURDATE() matches MySQL server timezone
  const [todayRows] = await db.execute(
    `SELECT COUNT(*) as studiedToday
     FROM study_sessions
     WHERE user_id = ? AND DATE(created_at) = CURDATE()`,
    [userId],
  );
  const studiedToday = Number((todayRows as any[])[0]?.studiedToday ?? 0);

  // 4. Distinct study dates in last 30 days — DATE_FORMAT returns plain strings
  const [dateRows] = await db.execute(
    `SELECT DISTINCT DATE_FORMAT(DATE(created_at), '%Y-%m-%d') as study_date
     FROM study_sessions
     WHERE user_id = ?
       AND created_at >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
     ORDER BY study_date DESC`,
    [userId],
  );
  const studyDates = (dateRows as any[]).map((r) => r.study_date as string);

  return {
    streak: user?.streak ?? 0,
    lastStudyDate: user?.last_study_date ?? null,
    totalCards,
    studiedToday,
    studyDates,
  };
};
