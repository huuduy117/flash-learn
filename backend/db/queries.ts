import { db } from "./index";

// USER QUERIES
export const createUser = async (
  name: string,
  email: string,
  hashedPassword: string,
) => {
  const [result] = await db.execute(
    "INSERT INTO users (name, email, password) VALUES (?, ?, ?)",
    [name, email, hashedPassword],
  );
  return result;
};

export const getUserByEmail = async (email: string) => {
  const [rows] = await db.execute("SELECT * FROM users WHERE email = ?", [
    email,
  ]);
  return rows?.[0] || null;
};

export const getUserById = async (id: number) => {
  const [rows] = await db.execute(
    "SELECT id, name, email, avatar, streak, created_at FROM users WHERE id = ?",
    [id],
  );
  return rows?.[0] || null;
};

// DECK QUERIES
export const createDeck = async (
  userId: number,
  name: string,
  topic: string,
  description?: string,
  color?: string,
) => {
  const [result] = await db.execute(
    "INSERT INTO decks (user_id, name, topic, description, color) VALUES (?, ?, ?, ?, ?)",
    [userId, name, topic, description || null, color || null],
  );
  return result;
};

export const getDecksByUserId = async (userId: number) => {
  const [rows] = await db.execute(
    `SELECT d.*, COUNT(c.id) as cardCount FROM decks d 
     LEFT JOIN cards c ON d.id = c.deck_id 
     WHERE d.user_id = ? 
     GROUP BY d.id 
     ORDER BY d.created_at DESC`,
    [userId],
  );
  return rows || [];
};

export const getDeckById = async (id: number) => {
  const [rows] = await db.execute(
    `SELECT d.*, COUNT(c.id) as cardCount FROM decks d 
     LEFT JOIN cards c ON d.id = c.deck_id 
     WHERE d.id = ? 
     GROUP BY d.id`,
    [id],
  );
  return rows?.[0] || null;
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
    [name, topic, description || null, color || null, id],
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
    "SELECT * FROM cards WHERE deck_id = ? ORDER BY created_at DESC",
    [deckId],
  );
  return rows || [];
};

export const getCardById = async (id: number) => {
  const [rows] = await db.execute("SELECT * FROM cards WHERE id = ?", [id]);
  return rows?.[0] || null;
};

export const updateCard = async (
  id: number,
  front: string,
  back: string,
  difficulty?: string,
) => {
  const [result] = await db.execute(
    `UPDATE cards SET front = ?, back = ?, difficulty = ?, updated_at = CURRENT_TIMESTAMP 
     WHERE id = ?`,
    [front, back, difficulty || "medium", id],
  );
  return result;
};

export const deleteCard = async (id: number) => {
  const [result] = await db.execute("DELETE FROM cards WHERE id = ?", [id]);
  return result;
};

export const updateCardReview = async (cardId: number, difficulty: string) => {
  const nextReview = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours later
  const [result] = await db.execute(
    `UPDATE cards SET repetitions = repetitions + 1, difficulty = ?, next_review = ?, updated_at = CURRENT_TIMESTAMP 
     WHERE id = ?`,
    [difficulty, nextReview, cardId],
  );
  return result;
};
