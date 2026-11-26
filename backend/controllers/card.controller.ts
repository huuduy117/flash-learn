import { Response } from "express";
import { AuthRequest } from "../middleware/auth";
import {
  createCard,
  createCardsBulk,
  getCardsByDeckId,
  getDueCardsByDeckId,
  getAllDueCardsByUserId,
  getCardById,
  updateCard,
  deleteCard,
  updateCardReview,
  getDeckById,
} from "../db/queries";
import { normalizeCardState } from "../services/srs.service";
import {
  normalizeCardMetadata,
  normalizeCardType,
  normalizeDeckType,
  normalizeOptionalText,
} from "../services/content.service";
import { getSupabaseClient } from "./user.controller";
import { logger } from "../logger";
import type {
  BulkCreateCardsInput,
  CreateCardInput,
  UpdateCardInput,
  ReviewCardInput,
} from "../shared/schemas";

const DIFFICULTIES = ["easy", "medium", "hard"] as const;
type Difficulty = (typeof DIFFICULTIES)[number];

const mapDifficulty = (value: unknown): Difficulty =>
  DIFFICULTIES.includes(value as Difficulty) ? (value as Difficulty) : "medium";

export const mapCard = (c: any) => ({
  id: String(c.id),
  deckId: String(c.deck_id),
  front: c.front,
  back: c.back,
  cardType: normalizeCardType(c.card_type, "basic"),
  hint: c.hint ?? null,
  explanation: c.explanation ?? null,
  imageUrl: c.image_url ?? null,
  audioUrl: c.audio_url ?? null,
  metadata: normalizeCardMetadata(c.metadata),
  difficulty: mapDifficulty(c.difficulty),
  repetitions: Number(c.repetitions ?? 0),
  easeFactor: c.ease_factor != null ? parseFloat(String(c.ease_factor)) : 2.5,
  intervalDays: Number(c.interval_days ?? 0),
  lapses: Number(c.lapses ?? 0),
  state: normalizeCardState(c.state),
  lastReviewed: c.last_reviewed_at ? new Date(c.last_reviewed_at) : null,
  nextReview: c.next_review ? new Date(c.next_review) : null,
  createdAt: new Date(c.created_at || Date.now()),
});

export const createCardController = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const {
      deckId,
      front,
      back,
      difficulty,
      cardType,
      hint,
      explanation,
      imageUrl,
      audioUrl,
      metadata,
    } = req.body as CreateCardInput;

    const deck = await getDeckById(deckId);
    if (!deck || deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden", code: "FORBIDDEN" });
    }

    const defaultCardType =
      deck.deck_type === "language" ? "vocabulary" : "basic";
    const resolvedCardType = normalizeCardType(cardType, defaultCardType);
    const resolvedHint = normalizeOptionalText(hint, 1000);
    const resolvedExplanation = normalizeOptionalText(explanation, 4000);
    const resolvedImageUrl = normalizeOptionalText(imageUrl, 1000);
    const resolvedAudioUrl = normalizeOptionalText(audioUrl, 1000);
    const resolvedMetadata = normalizeCardMetadata(metadata);

    const result = await createCard(deckId, front, back, difficulty, {
      cardType: resolvedCardType,
      hint: resolvedHint,
      explanation: resolvedExplanation,
      imageUrl: resolvedImageUrl,
      audioUrl: resolvedAudioUrl,
      metadata: resolvedMetadata,
    });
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

export const bulkCreateCardsController = async (
  req: AuthRequest,
  res: Response,
) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const { deckId, cards } = req.body as BulkCreateCardsInput;
    const deck = await getDeckById(deckId);
    if (!deck || deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden", code: "FORBIDDEN" });
    }

    const defaultCardType =
      deck.deck_type === "language" ? "vocabulary" : "concept";

    const items = cards.map((card) => ({
      front: card.front,
      back: card.back,
      difficulty: card.difficulty ?? "medium",
      extras: {
        cardType: normalizeCardType(card.cardType, defaultCardType),
        hint: normalizeOptionalText(card.hint, 1000),
        explanation: normalizeOptionalText(card.explanation, 4000),
        imageUrl: normalizeOptionalText(card.imageUrl, 1000),
        audioUrl: normalizeOptionalText(card.audioUrl, 1000),
        metadata: normalizeCardMetadata(card.metadata),
      },
    }));

    const rows = await createCardsBulk(deckId, items);
    const createdCards = rows.map(mapCard);

    logger.info(
      { userId, deckId, count: createdCards.length },
      "cards_bulk_created",
    );

    return res.status(201).json({
      message: `Successfully saved ${createdCards.length} cards`,
      count: createdCards.length,
      cards: createdCards,
    });
  } catch (error) {
    logger.error({ err: error, userId: req.userId }, "bulk_create_cards_failed");
    return res.status(500).json({
      message: "Failed to save cards",
      code: "BULK_CREATE_CARDS_FAILED",
    });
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

export const getTodayDueCards = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const rawLimit = Number(req.query.limit);
    const limit =
      Number.isFinite(rawLimit) && rawLimit > 0
        ? Math.min(Math.floor(rawLimit), 200)
        : 100;

    const rows = await getAllDueCardsByUserId(userId, limit);
    const cards = (rows as any[]).map((c) => ({
      ...mapCard(c),
      deckName: c.deck_name || "",
      deckType: normalizeDeckType(c.deck_type),
      sourceLang: c.source_lang || null,
      targetLang: c.target_lang || null,
    }));

    return res.json({
      message: "Today's due cards retrieved successfully",
      cards,
      totalDue: cards.length,
    });
  } catch (error) {
    logger.error({ err: error, userId: req.userId }, "get_today_due_cards_failed");
    return res
      .status(500)
      .json({ message: "Failed to get today's due cards", code: "GET_TODAY_DUE_FAILED" });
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
    const {
      front,
      back,
      difficulty,
      cardType,
      hint,
      explanation,
      imageUrl,
      audioUrl,
      metadata,
    } = req.body as UpdateCardInput;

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

    const existingCardType = normalizeCardType(card.card_type, "basic");
    await updateCard(id, front, back, difficulty, {
      cardType:
        cardType !== undefined
          ? normalizeCardType(cardType, existingCardType)
          : existingCardType,
      hint:
        hint !== undefined
          ? normalizeOptionalText(hint, 1000)
          : card.hint ?? null,
      explanation:
        explanation !== undefined
          ? normalizeOptionalText(explanation, 4000)
          : card.explanation ?? null,
      imageUrl:
        imageUrl !== undefined
          ? normalizeOptionalText(imageUrl, 1000)
          : card.image_url ?? null,
      audioUrl:
        audioUrl !== undefined
          ? normalizeOptionalText(audioUrl, 1000)
          : card.audio_url ?? null,
      metadata:
        metadata !== undefined
          ? normalizeCardMetadata(metadata)
          : normalizeCardMetadata(card.metadata),
    });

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
    const { rating, difficulty, responseTimeMs } = req.body as ReviewCardInput;

    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const safeResponseTimeMs =
      typeof responseTimeMs === "number" &&
      Number.isFinite(responseTimeMs) &&
      responseTimeMs >= 0
        ? Math.min(Math.round(responseTimeMs), 600_000)
        : null;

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

    const schedule = await updateCardReview(id, {
      userId,
      rating,
      difficulty,
      responseTimeMs: safeResponseTimeMs,
    });

    return res.json({
      message: "Card review recorded",
      card: {
        ...mapCard(await getCardById(id)),
        ...schedule,
        nextReview: schedule.nextReview,
      },
      review: schedule,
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

export const uploadCardImage = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const file = (req as any).file as Express.Multer.File | undefined;
    if (!file) {
      return res
        .status(400)
        .json({ message: "No image file uploaded", code: "NO_FILE" });
    }

    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!allowedTypes.includes(file.mimetype)) {
      return res.status(400).json({
        message: "Only JPEG, PNG, WebP, and GIF images are allowed",
        code: "INVALID_FILE_TYPE",
      });
    }

    if (file.size > 5 * 1024 * 1024) {
      return res.status(400).json({
        message: "Image must be smaller than 5 MB",
        code: "FILE_TOO_LARGE",
      });
    }

    const bucket = process.env.SUPABASE_CARD_MEDIA_BUCKET || "card-media";
    const ext = file.originalname.split(".").pop() ?? "jpg";
    const storagePath = `${userId}/card_${Date.now()}.${ext}`;

    let supabase;
    try {
      supabase = getSupabaseClient();
    } catch (e: any) {
      logger.error({ err: e }, "supabase_not_configured");
      return res.status(500).json({
        message: "Card media upload is not configured",
        code: "STORAGE_NOT_CONFIGURED",
      });
    }

    const { error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(storagePath, file.buffer, {
        contentType: file.mimetype,
        upsert: true,
      });

    if (uploadError) {
      logger.error({ err: uploadError, userId }, "supabase_card_upload_failed");
      return res
        .status(500)
        .json({ message: "Failed to upload card image", code: "UPLOAD_FAILED" });
    }

    const { data: urlData } = supabase.storage
      .from(bucket)
      .getPublicUrl(storagePath);

    return res.status(201).json({
      message: "Card image uploaded successfully",
      imageUrl: urlData.publicUrl,
    });
  } catch (error) {
    logger.error({ err: error, userId: req.userId }, "upload_card_image_failed");
    return res
      .status(500)
      .json({ message: "Failed to upload card image", code: "UPLOAD_CARD_IMAGE_FAILED" });
  }
};
