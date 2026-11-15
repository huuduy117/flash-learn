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
import { logger } from "../logger";
import type {
  CreateCardInput,
  UpdateCardInput,
  ReviewCardInput,
} from "../shared/schemas";

const DIFFICULTIES = ["easy", "medium", "hard"] as const;
type Difficulty = (typeof DIFFICULTIES)[number];

const mapDifficulty = (value: unknown): Difficulty =>
  DIFFICULTIES.includes(value as Difficulty) ? (value as Difficulty) : "medium";

const mapCard = (c: any) => ({
  id: String(c.id),
  deckId: String(c.deck_id),
  front: c.front,
  back: c.back,
  difficulty: mapDifficulty(c.difficulty),
  repetitions: Number(c.repetitions ?? 0),
  easeFactor: c.ease_factor != null ? parseFloat(String(c.ease_factor)) : 2.5,
  intervalDays: Number(c.interval_days ?? 0),
  nextReview: c.next_review ? new Date(c.next_review) : null,
  createdAt: new Date(c.created_at || Date.now()),
});

export const createCardController = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const { deckId, front, back, difficulty } = req.body as CreateCardInput;

    const deck = await getDeckById(deckId);
    if (!deck || deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden", code: "FORBIDDEN" });
    }

    const result = await createCard(deckId, front, back, difficulty);
    const createdCard = await getCardById(result.insertId);

    logger.info(
      { userId, deckId, cardId: result.insertId },
      "card_created",
    );

    return res.status(201).json({
      message: "Card created successfully",
      card: mapCard(createdCard),
    });
  } catch (error) {
    logger.error({ err: error, userId: req.userId }, "create_card_failed");
    return res
      .status(500)
      .json({ message: "Failed to create card", code: "CREATE_CARD_FAILED" });
  }
};

export const getCards = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const deckId = Number(req.params.deckId);

    const deck = await getDeckById(deckId);
    if (!deck || deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden", code: "FORBIDDEN" });
    }

    const cards = await getCardsByDeckId(deckId);

    return res.json({
      message: "Cards retrieved successfully",
      cards: (cards as any[]).map(mapCard),
    });
  } catch (error) {
    logger.error({ err: error, deckId: req.params.deckId }, "get_cards_failed");
    return res
      .status(500)
      .json({ message: "Failed to get cards", code: "GET_CARDS_FAILED" });
  }
};

export const getDueCards = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const deckId = Number(req.params.deckId);

    const deck = await getDeckById(deckId);
    if (!deck || deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden", code: "FORBIDDEN" });
    }

    const cards = await getDueCardsByDeckId(deckId);

    return res.json({
      message: "Due cards retrieved successfully",
      cards: (cards as any[]).map(mapCard),
    });
  } catch (error) {
    logger.error(
      { err: error, deckId: req.params.deckId },
      "get_due_cards_failed",
    );
    return res
      .status(500)
      .json({ message: "Failed to get due cards", code: "GET_DUE_CARDS_FAILED" });
  }
};

export const getCard = async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const userId = req.userId;

    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const card = await getCardById(id);

    if (!card) {
      return res
        .status(404)
        .json({ message: "Card not found", code: "CARD_NOT_FOUND" });
    }

    const deck = await getDeckById(card.deck_id);
    if (!deck || deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden", code: "FORBIDDEN" });
    }

    return res.json({
      message: "Card retrieved successfully",
      card: mapCard(card),
    });
  } catch (error) {
    logger.error({ err: error, cardId: req.params.id }, "get_card_failed");
    return res
      .status(500)
      .json({ message: "Failed to get card", code: "GET_CARD_FAILED" });
  }
};

export const updateCardController = async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const userId = req.userId;
    const { front, back, difficulty } = req.body as UpdateCardInput;

    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const card = await getCardById(id);

    if (!card) {
      return res
        .status(404)
        .json({ message: "Card not found", code: "CARD_NOT_FOUND" });
    }

    const deck = await getDeckById(card.deck_id);
    if (!deck || deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden", code: "FORBIDDEN" });
    }

    await updateCard(id, front, back, difficulty);
    const updatedCard = await getCardById(id);

    return res.json({
      message: "Card updated successfully",
      card: mapCard(updatedCard),
    });
  } catch (error) {
    logger.error({ err: error, cardId: req.params.id }, "update_card_failed");
    return res
      .status(500)
      .json({ message: "Failed to update card", code: "UPDATE_CARD_FAILED" });
  }
};

export const deleteCardController = async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const userId = req.userId;

    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const card = await getCardById(id);

    if (!card) {
      return res
        .status(404)
        .json({ message: "Card not found", code: "CARD_NOT_FOUND" });
    }

    const deck = await getDeckById(card.deck_id);
    if (!deck || deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden", code: "FORBIDDEN" });
    }

    await deleteCard(id);

    return res.json({
      message: "Card deleted successfully",
      cardId: id,
    });
  } catch (error) {
    logger.error({ err: error, cardId: req.params.id }, "delete_card_failed");
    return res
      .status(500)
      .json({ message: "Failed to delete card", code: "DELETE_CARD_FAILED" });
  }
};

export const reviewCard = async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const userId = req.userId;
    const { difficulty } = req.body as ReviewCardInput;

    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const card = await getCardById(id);

    if (!card) {
      return res
        .status(404)
        .json({ message: "Card not found", code: "CARD_NOT_FOUND" });
    }

    const deck = await getDeckById(card.deck_id);
    if (!deck || deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden", code: "FORBIDDEN" });
    }

    const schedule = await updateCardReview(id, difficulty);

    return res.json({
      message: "Card review recorded",
      card: {
        ...mapCard(await getCardById(id)),
        ...schedule,
        nextReview: schedule.nextReview,
      },
    });
  } catch (error: any) {
    if (error?.code === "NOT_FOUND") {
      return res
        .status(404)
        .json({ message: "Card not found", code: "CARD_NOT_FOUND" });
    }
    logger.error({ err: error, cardId: req.params.id }, "review_card_failed");
    return res
      .status(500)
      .json({ message: "Failed to review card", code: "REVIEW_CARD_FAILED" });
  }
};
