import { Response } from "express";
import { AuthRequest } from "../middleware/auth";
import {
  createCard,
  getCardsByDeckId,
  getDueCardsByDeckId,
  getCardById,
  updateCard,
  deleteCard,
  updateCardReview,
  getDeckById,
} from "../db/queries";

export const createCardController = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const { deckId, front, back, difficulty } = req.body;

    if (!deckId || !front || !back) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    // Verify deck ownership
    const deck = await getDeckById(deckId);
    if (!deck || deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden" });
    }

    const result = await createCard(
      deckId,
      front,
      back,
      difficulty || "medium",
    );
    const cardId = (result as any).insertId;

    // Get the created card to return full data
    const createdCard = await getCardById(cardId);

    return res.status(201).json({
      message: "Card created successfully",
      card: {
        id: cardId,
        deckId,
        front,
        back,
        difficulty: difficulty || "medium",
        repetitions: 0,
        easeFactor: 2.5,
        nextReview: createdCard?.next_review,
      },
    });
  } catch (error) {
    console.error("Create card error:", error);
    return res.status(500).json({ message: "Failed to create card", error });
  }
};

export const getCards = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const deckId = req.params.deckId as string;

    // Verify deck ownership
    const deck = await getDeckById(parseInt(deckId));
    if (!deck || deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden" });
    }

    const cards = await getCardsByDeckId(parseInt(deckId));

    const mapDifficulty = (difficulty: any): "easy" | "medium" | "hard" => {
      if (
        difficulty === "easy" ||
        difficulty === "medium" ||
        difficulty === "hard"
      )
        return difficulty;
      return "medium";
    };

    // Map DB card columns (id, deck_id, front, back, difficulty) to frontend Flashcard shape.
    const mappedCards = (cards as any[]).map((c) => ({
      id: String(c.id),
      deckId: String(c.deck_id),
      front: c.front,
      back: c.back,
      difficulty: mapDifficulty(c.difficulty),
      repetitions: c.repetitions ?? 0,
      easeFactor: parseFloat(c.ease_factor) ?? 2.5,
      nextReview: c.next_review ? new Date(c.next_review) : null,
      createdAt: new Date(c.created_at || Date.now()),
    }));

    return res.json({
      message: "Cards retrieved successfully",
      cards: mappedCards,
    });
  } catch (error) {
    console.error("Get cards error:", error);
    return res.status(500).json({ message: "Failed to get cards", error });
  }
};

export const getDueCards = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const deckId = req.params.deckId as string;

    // Verify deck ownership
    const deck = await getDeckById(parseInt(deckId));
    if (!deck || deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden" });
    }

    const cards = await getDueCardsByDeckId(parseInt(deckId));

    const mapDifficulty = (difficulty: any): "easy" | "medium" | "hard" => {
      if (
        difficulty === "easy" ||
        difficulty === "medium" ||
        difficulty === "hard"
      )
        return difficulty;
      return "medium";
    };

    // Map DB card columns to frontend Flashcard shape.
    const mappedCards = (cards as any[]).map((c) => ({
      id: String(c.id),
      deckId: String(c.deck_id),
      front: c.front,
      back: c.back,
      difficulty: mapDifficulty(c.difficulty),
      repetitions: c.repetitions ?? 0,
      easeFactor: parseFloat(c.ease_factor) ?? 2.5,
      nextReview: c.next_review ? new Date(c.next_review) : null,
      createdAt: new Date(c.created_at || Date.now()),
    }));

    return res.json({
      message: "Due cards retrieved successfully",
      cards: mappedCards,
    });
  } catch (error) {
    console.error("Get due cards error:", error);
    return res.status(500).json({ message: "Failed to get due cards", error });
  }
};

export const getCard = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string;
    const userId = req.userId;

    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const card = await getCardById(parseInt(id));

    if (!card) {
      return res.status(404).json({ message: "Card not found" });
    }

    // Verify deck ownership
    const deck = await getDeckById(card.deck_id);
    if (!deck || deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden" });
    }

    return res.json({
      message: "Card retrieved successfully",
      card: {
        ...card,
        id: String((card as any).id),
        deckId: String((card as any).deck_id),
        difficulty:
          (card as any).difficulty === "easy" ||
          (card as any).difficulty === "hard" ||
          (card as any).difficulty === "medium"
            ? (card as any).difficulty
            : "medium",
        repetitions: (card as any).repetitions ?? 0,
        easeFactor: parseFloat((card as any).ease_factor) ?? 2.5,
        nextReview: (card as any).next_review
          ? new Date((card as any).next_review)
          : null,
        createdAt: new Date((card as any).created_at || Date.now()),
      },
    });
  } catch (error) {
    console.error("Get card error:", error);
    return res.status(500).json({ message: "Failed to get card", error });
  }
};

export const updateCardController = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string;
    const userId = req.userId;
    const { front, back, difficulty } = req.body;

    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    if (!front || !back) {
      return res.status(400).json({ message: "Front and back are required" });
    }

    const card = await getCardById(parseInt(id));

    if (!card) {
      return res.status(404).json({ message: "Card not found" });
    }

    // Verify deck ownership
    const deck = await getDeckById(card.deck_id);
    if (!deck || deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden" });
    }

    await updateCard(parseInt(id), front, back, difficulty);

    // Return updated card
    const updatedCard = await getCardById(parseInt(id));

    return res.json({
      message: "Card updated successfully",
      card: {
        id: String((updatedCard as any).id),
        deckId: String((updatedCard as any).deck_id),
        front: (updatedCard as any).front,
        back: (updatedCard as any).back,
        difficulty:
          (updatedCard as any).difficulty === "easy" ||
          (updatedCard as any).difficulty === "hard" ||
          (updatedCard as any).difficulty === "medium"
            ? (updatedCard as any).difficulty
            : "medium",
        repetitions: (updatedCard as any).repetitions ?? 0,
        easeFactor: parseFloat((updatedCard as any).ease_factor) ?? 2.5,
        nextReview: (updatedCard as any).next_review
          ? new Date((updatedCard as any).next_review)
          : null,
        createdAt: new Date((updatedCard as any).created_at || Date.now()),
      },
    });
  } catch (error) {
    console.error("Update card error:", error);
    return res.status(500).json({ message: "Failed to update card", error });
  }
};

export const deleteCardController = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string;
    const userId = req.userId;

    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const card = await getCardById(parseInt(id));

    if (!card) {
      return res.status(404).json({ message: "Card not found" });
    }

    // Verify deck ownership
    const deck = await getDeckById(card.deck_id);
    if (!deck || deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden" });
    }

    await deleteCard(parseInt(id));

    return res.json({
      message: "Card deleted successfully",
      cardId: parseInt(id),
    });
  } catch (error) {
    console.error("Delete card error:", error);
    return res.status(500).json({ message: "Failed to delete card", error });
  }
};

export const reviewCard = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string;
    const userId = req.userId;
    const { difficulty } = req.body;

    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    if (!difficulty || !["easy", "medium", "hard"].includes(difficulty)) {
      return res.status(400).json({ message: "Invalid difficulty" });
    }

    const card = await getCardById(parseInt(id));

    if (!card) {
      return res.status(404).json({ message: "Card not found" });
    }

    // Verify deck ownership
    const deck = await getDeckById(card.deck_id);
    if (!deck || deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden" });
    }

    await updateCardReview(parseInt(id), difficulty);

    return res.json({
      message: "Card review recorded",
    });
  } catch (error) {
    console.error("Review card error:", error);
    return res.status(500).json({ message: "Failed to review card", error });
  }
};
