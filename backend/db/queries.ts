import { db } from "./index";

// USER QUERIES
export const createUser = async (
  email: string,
  hashedPassword: string,
) => {
  const [result] = await db.execute(
    "INSERT INTO Users (email, password_hash) VALUES (?, ?)",
    [email, hashedPassword],
  );
  return result;
};

export const getUserByEmail = async (email: string) => {
  const [rows] = await db.execute(
    "SELECT id, email, password_hash, created_at FROM Users WHERE email = ?",
    [email],
  );
  return (rows as any[])[0] ?? null;
};

export const getUserById = async (id: number) => {
  const [rows] = await db.execute(
    "SELECT id, email, created_at FROM Users WHERE id = ?",
    [id],
  );
  return (rows as any[])[0] ?? null;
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
    // DB schema currently: Decks(user_id, title, description)
    // We accept (name/topic/color) from controllers, but only persist fields that exist.
    "INSERT INTO Decks (user_id, title, description) VALUES (?, ?, ?)",
    [userId, name, description || null],
  );
  return result;
};

export const getDecksByUserId = async (userId: number) => {
  const [rows] = await db.execute(
    // DB schema currently: Decks(id,user_id,title,description), Cards(id,deck_id,...)
    `SELECT d.*, COUNT(c.id) as cardCount
     FROM Decks d
     LEFT JOIN Cards c ON d.id = c.deck_id
     WHERE d.user_id = ?
     GROUP BY d.id
     ORDER BY d.id DESC`,
    [userId],
  );
  return rows || [];
};

export const getDeckById = async (id: number) => {
  const [rows] = await db.execute(
    `SELECT d.*, COUNT(c.id) as cardCount FROM Decks d 
     LEFT JOIN Cards c ON d.id = c.deck_id 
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
    // DB schema currently: Decks(title, description)
    "UPDATE Decks SET title = ?, description = ? WHERE id = ?",
    [name, description || null, id],
  );
  return result;
};

export const deleteDeck = async (id: number) => {
  const [result] = await db.execute("DELETE FROM Decks WHERE id = ?", [id]);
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
    // DB schema currently: Cards(deck_id, front, back, status)
    // Store difficulty into status so UI can still display it.
    "INSERT INTO Cards (deck_id, front, back, status) VALUES (?, ?, ?, ?)",
    [deckId, front, back, difficulty],
  );
  return result;
};

export const getCardsByDeckId = async (deckId: number) => {
  const [rows] = await db.execute(
    // DB schema currently has no created_at; use id ordering as a proxy.
    "SELECT * FROM Cards WHERE deck_id = ? ORDER BY id DESC",
    [deckId],
  );
  return rows || [];
};

export const getCardById = async (id: number) => {
  const [rows] = await db.execute("SELECT * FROM Cards WHERE id = ?", [id]);
  return (rows as any[])[0] ?? null;
};

export const updateCard = async (
  id: number,
  front: string,
  back: string,
  difficulty?: string,
) => {
  const [result] = await db.execute(
    // DB schema currently: Cards(front, back, status)
    `UPDATE Cards SET front = ?, back = ?, status = ?
     WHERE id = ?`,
    [front, back, difficulty || "medium", id],
  );
  return result;
};

export const deleteCard = async (id: number) => {
  const [result] = await db.execute("DELETE FROM Cards WHERE id = ?", [id]);
  return result;
};

export const updateCardReview = async (cardId: number, difficulty: string) => {
  const [result] = await db.execute(
    // DB schema currently has no repetition/next_review columns.
    // Minimal behavior: update status to the last difficulty.
    `UPDATE Cards SET status = ? WHERE id = ?`,
    [difficulty, cardId],
  );
  return result;
};
