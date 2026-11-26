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

const mapDeckRow = (d: any) => ({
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
  lastStudied: d.lastStudied || null,
});

export const createDeckController = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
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
    } = req.body;

    if (!name) {
      return res.status(400).json({ message: "Deck name is required" });
    }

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
    const deckId = (result as any).insertId;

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
    console.error("Create deck error:", error);
    return res.status(500).json({ message: "Failed to create deck", error });
  }
};

export const getDecks = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const decks = await getDecksByUserId(userId);
    const mappedDecks = (decks as any[]).map(mapDeckRow);

    return res.json({
      message: "Decks retrieved successfully",
      decks: mappedDecks,
    });
  } catch (error) {
    console.error("Get decks error:", error);
    return res.status(500).json({ message: "Failed to get decks", error });
  }
};

export const getDeck = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseInt(req.params.id as string, 10);
    const userId = req.userId;

    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    if (isNaN(id) || id <= 0) {
      return res.status(400).json({ message: "Invalid deck ID" });
    }

    const deck = await getDeckById(id);

    if (!deck) {
      return res.status(404).json({ message: "Deck not found" });
    }

    // Check ownership
    if (deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden" });
    }

    return res.json({
      message: "Deck retrieved successfully",
      deck: mapDeckRow(deck),
    });
  } catch (error) {
    console.error("Get deck error:", error);
    return res.status(500).json({ message: "Failed to get deck", error });
  }
};

export const updateDeckController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseInt(req.params.id as string, 10);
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
    } = req.body;

    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    if (isNaN(id) || id <= 0) {
      return res.status(400).json({ message: "Invalid deck ID" });
    }

    if (!name) {
      return res.status(400).json({ message: "Deck name is required" });
    }

    const deck = await getDeckById(id);

    if (!deck) {
      return res.status(404).json({ message: "Deck not found" });
    }

    // Check ownership
    if (deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden" });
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

    // Return updated deck
    const updatedDeck = await getDeckById(id);

    return res.json({
      message: "Deck updated successfully",
      deck: mapDeckRow(updatedDeck),
    });
  } catch (error) {
    console.error("Update deck error:", error);
    return res.status(500).json({ message: "Failed to update deck", error });
  }
};

export const deleteDeckController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseInt(req.params.id as string, 10);
    const userId = req.userId;

    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    if (isNaN(id) || id <= 0) {
      return res.status(400).json({ message: "Invalid deck ID" });
    }

    const deck = await getDeckById(id);

    if (!deck) {
      return res.status(404).json({ message: "Deck not found" });
    }

    // Check ownership
    if (deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden" });
    }

    await deleteDeck(id);

    return res.json({
      message: "Deck deleted successfully",
      deckId: id,
    });
  } catch (error) {
    console.error("Delete deck error:", error);
    return res.status(500).json({ message: "Failed to delete deck", error });
  }
};
