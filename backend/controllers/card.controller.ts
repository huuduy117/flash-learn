import { Response } from "express";
import { AuthRequest } from "../middleware/auth";
import {
  createCard,
  getCardsByDeckId,
  getDueCardsByDeckId,
  getAllDueCardsByUserId,
  getCardById,
  updateCard,
  deleteCard,
  updateCardReview,
  getDeckById,
} from "../db/queries";
import { normalizeCardState, normalizeRating } from "../services/srs.service";
import {
  normalizeCardMetadata,
  normalizeCardType,
  normalizeDeckType,
  normalizeOptionalText,
} from "../services/content.service";
import { getSupabaseClient } from "./user.controller";

const mapDifficulty = (difficulty: any): "easy" | "medium" | "hard" => {
  if (difficulty === "easy" || difficulty === "medium" || difficulty === "hard") {
    return difficulty;
  }
  return "medium";
};

const mapCardRow = (c: any) => ({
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
  easeFactor: Number.isFinite(parseFloat(c.ease_factor))
    ? parseFloat(c.ease_factor)
    : 2.5,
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
      return res.status(401).json({ message: "Unauthorized" });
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
    } = req.body;

    if (!deckId || !front || !back) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    // Verify deck ownership
    const deck = await getDeckById(deckId);
    if (!deck || deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden" });
    }

    const defaultCardType =
      deck.deck_type === "language" ? "vocabulary" : "basic";
    const resolvedCardType = normalizeCardType(cardType, defaultCardType);
    const resolvedHint = normalizeOptionalText(hint, 1000);
    const resolvedExplanation = normalizeOptionalText(explanation, 4000);
    const resolvedImageUrl = normalizeOptionalText(imageUrl, 1000);
    const resolvedAudioUrl = normalizeOptionalText(audioUrl, 1000);
    const resolvedMetadata = normalizeCardMetadata(metadata);

    const result = await createCard(
      deckId,
      front,
      back,
      difficulty || "medium",
      {
        cardType: resolvedCardType,
        hint: resolvedHint,
        explanation: resolvedExplanation,
        imageUrl: resolvedImageUrl,
        audioUrl: resolvedAudioUrl,
        metadata: resolvedMetadata,
      },
    );
    const cardId = (result as any).insertId;

    // Get the created card to return full data
    const createdCard = await getCardById(cardId);

    return res.status(201).json({
      message: "Card created successfully",
      card: createdCard
        ? mapCardRow(createdCard)
        : {
            id: String(cardId),
            deckId: String(deckId),
            front,
            back,
            cardType: resolvedCardType,
            hint: resolvedHint,
            explanation: resolvedExplanation,
            imageUrl: resolvedImageUrl,
            audioUrl: resolvedAudioUrl,
            metadata: resolvedMetadata,
            difficulty: mapDifficulty(difficulty),
            repetitions: 0,
            easeFactor: 2.5,
            intervalDays: 0,
            lapses: 0,
            state: "new" as const,
            lastReviewed: null,
            nextReview: new Date(),
            createdAt: new Date(),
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

    const deckId = parseInt(req.params.deckId as string, 10);
    if (isNaN(deckId) || deckId <= 0) {
      return res.status(400).json({ message: "Invalid deck ID" });
    }

    // Verify deck ownership
    const deck = await getDeckById(deckId);
    if (!deck || deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden" });
    }

    const cards = await getCardsByDeckId(deckId);
    const mappedCards = (cards as any[]).map(mapCardRow);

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

    const deckId = parseInt(req.params.deckId as string, 10);
    if (isNaN(deckId) || deckId <= 0) {
      return res.status(400).json({ message: "Invalid deck ID" });
    }

    // Verify deck ownership
    const deck = await getDeckById(deckId);
    if (!deck || deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden" });
    }

    const cards = await getDueCardsByDeckId(deckId);
    const mappedCards = (cards as any[]).map(mapCardRow);

    return res.json({
      message: "Due cards retrieved successfully",
      cards: mappedCards,
    });
  } catch (error) {
    console.error("Get due cards error:", error);
    return res.status(500).json({ message: "Failed to get due cards", error });
  }
};

export const getTodayDueCards = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const rawLimit = Number(req.query.limit);
    const limit =
      Number.isFinite(rawLimit) && rawLimit > 0
        ? Math.min(Math.floor(rawLimit), 200)
        : 100;

    const rows = await getAllDueCardsByUserId(userId, limit);
    const cards = (rows as any[]).map((c) => ({
      ...mapCardRow(c),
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
    console.error("Get today due cards error:", error);
    return res
      .status(500)
      .json({ message: "Failed to get today's due cards", error });
  }
};

export const getCard = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseInt(req.params.id as string, 10);
    const userId = req.userId;

    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    if (isNaN(id) || id <= 0) {
      return res.status(400).json({ message: "Invalid card ID" });
    }

    const card = await getCardById(id);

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
      card: mapCardRow(card),
    });
  } catch (error) {
    console.error("Get card error:", error);
    return res.status(500).json({ message: "Failed to get card", error });
  }
};

export const updateCardController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseInt(req.params.id as string, 10);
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
    } = req.body;

    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    if (isNaN(id) || id <= 0) {
      return res.status(400).json({ message: "Invalid card ID" });
    }

    if (!front || !back) {
      return res.status(400).json({ message: "Front and back are required" });
    }

    const card = await getCardById(id);

    if (!card) {
      return res.status(404).json({ message: "Card not found" });
    }

    // Verify deck ownership
    const deck = await getDeckById(card.deck_id);
    if (!deck || deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden" });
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

    // Return updated card
    const updatedCard = await getCardById(id);

    return res.json({
      message: "Card updated successfully",
      card: mapCardRow(updatedCard),
    });
  } catch (error) {
    console.error("Update card error:", error);
    return res.status(500).json({ message: "Failed to update card", error });
  }
};

export const deleteCardController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseInt(req.params.id as string, 10);
    const userId = req.userId;

    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    if (isNaN(id) || id <= 0) {
      return res.status(400).json({ message: "Invalid card ID" });
    }

    const card = await getCardById(id);

    if (!card) {
      return res.status(404).json({ message: "Card not found" });
    }

    // Verify deck ownership
    const deck = await getDeckById(card.deck_id);
    if (!deck || deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden" });
    }

    await deleteCard(id);

    return res.json({
      message: "Card deleted successfully",
      cardId: id,
    });
  } catch (error) {
    console.error("Delete card error:", error);
    return res.status(500).json({ message: "Failed to delete card", error });
  }
};

export const reviewCard = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseInt(req.params.id as string, 10);
    const userId = req.userId;
    const { rating, difficulty, responseTimeMs } = req.body;

    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    if (isNaN(id) || id <= 0) {
      return res.status(400).json({ message: "Invalid card ID" });
    }

    const normalizedRating = normalizeRating({ rating, difficulty });
    if (!normalizedRating) {
      return res
        .status(400)
        .json({ message: "Invalid rating. Expected again, hard, good, or easy." });
    }

    const safeResponseTimeMs =
      typeof responseTimeMs === "number" &&
      Number.isFinite(responseTimeMs) &&
      responseTimeMs >= 0
        ? Math.min(Math.round(responseTimeMs), 600_000)
        : null;

    const card = await getCardById(id);

    if (!card) {
      return res.status(404).json({ message: "Card not found" });
    }

    // Verify deck ownership
    const deck = await getDeckById(card.deck_id);
    if (!deck || deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden" });
    }

    const review = await updateCardReview(
      id,
      userId,
      normalizedRating,
      safeResponseTimeMs,
    );

    return res.json({
      message: "Card review recorded",
      review,
    });
  } catch (error) {
    console.error("Review card error:", error);
    return res.status(500).json({ message: "Failed to review card", error });
  }
};

export const uploadCardImage = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const file = (req as any).file as Express.Multer.File | undefined;
    if (!file) {
      return res.status(400).json({ message: "No image file uploaded" });
    }

    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!allowedTypes.includes(file.mimetype)) {
      return res
        .status(400)
        .json({ message: "Only JPEG, PNG, WebP, and GIF images are allowed" });
    }

    if (file.size > 5 * 1024 * 1024) {
      return res
        .status(400)
        .json({ message: "Image must be smaller than 5 MB" });
    }

    const bucket = process.env.SUPABASE_CARD_MEDIA_BUCKET || "card-media";
    const ext = file.originalname.split(".").pop() ?? "jpg";
    const storagePath = `${userId}/card_${Date.now()}.${ext}`;

    let supabase;
    try {
      supabase = getSupabaseClient();
    } catch (e: any) {
      console.error("Supabase config error:", e.message);
      return res
        .status(500)
        .json({ message: "Card media upload is not configured" });
    }

    const { error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(storagePath, file.buffer, {
        contentType: file.mimetype,
        upsert: true,
      });

    if (uploadError) {
      console.error("Supabase card image upload error:", uploadError);
      return res.status(500).json({ message: "Failed to upload card image" });
    }

    const { data: urlData } = supabase.storage
      .from(bucket)
      .getPublicUrl(storagePath);

    return res.status(201).json({
      message: "Card image uploaded successfully",
      imageUrl: urlData.publicUrl,
    });
  } catch (error) {
    console.error("uploadCardImage error:", error);
    return res.status(500).json({ message: "Failed to upload card image" });
  }
};
