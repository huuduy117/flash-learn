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
      "SELECT id, name, email, created_at FROM users WHERE id = ?",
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
  const [result] = await db.execute(
    // DB schema currently: decks (user_id, name, topic, description, color)
    "INSERT INTO decks (user_id, name, topic, description, color) VALUES (?, ?, ?, ?, ?)",
    [userId, name, topic || null, description || null, color || null],
  );
  return result;
};

export const getDecksByUserId = async (userId: number) => {
  const [rows] = await db.execute(
    // DB schema currently: decks(id,user_id,name,topic,description,color), cards(id,deck_id,...)
    `SELECT d.*, COUNT(c.id) as cardCount
     FROM decks d
     LEFT JOIN cards c ON d.id = c.deck_id
     WHERE d.user_id = ?
     GROUP BY d.id
     ORDER BY d.id DESC`,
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
    // DB schema currently: cards(deck_id, front, back, difficulty)
    "INSERT INTO cards (deck_id, front, back, difficulty) VALUES (?, ?, ?, ?)",
    [deckId, front, back, difficulty],
  );
  return result;
};

export const getCardsByDeckId = async (deckId: number) => {
  const [rows] = await db.execute(
    // DB schema currently has created_at and updated_at; order by id desc.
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
    // DB schema currently: cards(front, back, difficulty)
    `UPDATE cards SET front = ?, back = ?, difficulty = ?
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
  const [result] = await db.execute(
    // DB schema has difficulty; store copy of last difficulty.
    `UPDATE cards SET difficulty = ? WHERE id = ?`,
    [difficulty, cardId],
  );
  return result;
};
