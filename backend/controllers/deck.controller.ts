import { Response } from "express";
import { AuthRequest } from "../middleware/auth";
import {
  createDeck,
  getDecksByUserId,
  getDeckById,
  updateDeck,
  deleteDeck,
} from "../db/queries";
import {
  normalizeDeckType,
  normalizeLangCode,
  normalizeLevel,
  normalizeTags,
} from "../services/content.service";
import { logger } from "../logger";
import type { CreateDeckInput, UpdateDeckInput } from "../shared/schemas";

const mapDeck = (d: any) => ({
  id: d.id,
  name: d.name || "",
  topic: d.topic || "",
  description: d.description || "",
  color: d.color || null,
  deckType: normalizeDeckType(d.deck_type),
  sourceLang: d.source_lang || null,
  targetLang: d.target_lang || null,
  level: d.level || null,
  tags: Array.isArray(d.tags) ? d.tags : [],
  isPublic: Boolean(d.is_public),
  cardCount: Number(d.cardCount ?? 0),
  dueCount: Number(d.dueCount ?? 0),
  newCount: Number(d.newCount ?? 0),
  masteredCount: Number(d.masteredCount ?? 0),
  userId: d.user_id,
  createdAt: d.created_at ?? null,
  lastStudied: d.lastStudied || null,
});

export const createDeckController = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const {
      name,
      topic,
      description,
      color,
      deckType,
      sourceLang,
      targetLang,
      level,
      tags,
      isPublic,
    } = req.body as CreateDeckInput;

    const normalizedType = normalizeDeckType(deckType);
    const normalizedSourceLang = normalizeLangCode(sourceLang);
    const normalizedTargetLang = normalizeLangCode(targetLang);
    const normalizedLevel = normalizeLevel(level);
    const normalizedTags = normalizeTags(tags);
    const normalizedIsPublic = Boolean(isPublic);

    const result = await createDeck(userId, name, topic, description, color, {
      deckType: normalizedType,
      sourceLang: normalizedSourceLang,
      targetLang: normalizedTargetLang,
      level: normalizedLevel,
      tags: normalizedTags,
      isPublic: normalizedIsPublic,
    });
    const deckId = result.insertId;

    logger.info({ userId, deckId }, "deck_created");

    return res.status(201).json({
      message: "Deck created successfully",
      deck: {
        id: deckId,
        name,
        topic: topic || "",
        description: description || "",
        color: color || null,
        deckType: normalizedType,
        sourceLang: normalizedSourceLang,
        targetLang: normalizedTargetLang,
        level: normalizedLevel,
        tags: normalizedTags,
        isPublic: normalizedIsPublic,
        cardCount: 0,
        dueCount: 0,
        newCount: 0,
        masteredCount: 0,
        userId,
        lastStudied: null,
      },
    });
  } catch (error) {
    logger.error({ err: error, userId: req.userId }, "create_deck_failed");
    return res
      .status(500)
      .json({ message: "Failed to create deck", code: "CREATE_DECK_FAILED" });
  }
};

export const getDecks = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const decks = await getDecksByUserId(userId);

    return res.json({
      message: "Decks retrieved successfully",
      decks: (decks as any[]).map(mapDeck),
    });
  } catch (error) {
    logger.error({ err: error, userId: req.userId }, "get_decks_failed");
    return res
      .status(500)
      .json({ message: "Failed to get decks", code: "GET_DECKS_FAILED" });
  }
};

export const getDeck = async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const userId = req.userId;

    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const deck = await getDeckById(id);

    if (!deck) {
      return res
        .status(404)
        .json({ message: "Deck not found", code: "DECK_NOT_FOUND" });
    }

    if (deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden", code: "FORBIDDEN" });
    }

    return res.json({
      message: "Deck retrieved successfully",
      deck: mapDeck(deck),
    });
  } catch (error) {
    logger.error({ err: error, deckId: req.params.id }, "get_deck_failed");
    return res
      .status(500)
      .json({ message: "Failed to get deck", code: "GET_DECK_FAILED" });
  }
};

export const updateDeckController = async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const userId = req.userId;
    const {
      name,
      topic,
      description,
      color,
      deckType,
      sourceLang,
      targetLang,
      level,
      tags,
      isPublic,
    } = req.body as UpdateDeckInput;

    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const deck = await getDeckById(id);

    if (!deck) {
      return res
        .status(404)
        .json({ message: "Deck not found", code: "DECK_NOT_FOUND" });
    }

    if (deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden", code: "FORBIDDEN" });
    }

    await updateDeck(id, name, topic, description, color, {
      deckType: deckType !== undefined ? normalizeDeckType(deckType) : undefined,
      sourceLang:
        sourceLang !== undefined
          ? normalizeLangCode(sourceLang)
          : deck.source_lang,
      targetLang:
        targetLang !== undefined
          ? normalizeLangCode(targetLang)
          : deck.target_lang,
      level: level !== undefined ? normalizeLevel(level) : deck.level,
      tags: tags !== undefined ? normalizeTags(tags) : undefined,
      isPublic: typeof isPublic === "boolean" ? isPublic : undefined,
    });

    const updatedDeck = await getDeckById(id);

    return res.json({
      message: "Deck updated successfully",
      deck: mapDeck(updatedDeck),
    });
  } catch (error) {
    logger.error({ err: error, deckId: req.params.id }, "update_deck_failed");
    return res
      .status(500)
      .json({ message: "Failed to update deck", code: "UPDATE_DECK_FAILED" });
  }
};

export const deleteDeckController = async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const userId = req.userId;

    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const deck = await getDeckById(id);

    if (!deck) {
      return res
        .status(404)
        .json({ message: "Deck not found", code: "DECK_NOT_FOUND" });
    }

    if (deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden", code: "FORBIDDEN" });
    }

    await deleteDeck(id);

    logger.info({ userId, deckId: id }, "deck_deleted");

    return res.json({
      message: "Deck deleted successfully",
      deckId: id,
    });
  } catch (error) {
    logger.error({ err: error, deckId: req.params.id }, "delete_deck_failed");
    return res
      .status(500)
      .json({ message: "Failed to delete deck", code: "DELETE_DECK_FAILED" });
  }
};
