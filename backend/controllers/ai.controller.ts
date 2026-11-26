import { Response as ExpressResponse } from "express";
import { AuthRequest } from "../middleware/auth";
import {
  getDeckById,
  createDeck,
  createCard,
  createCardsBulk,
  getCardById,
  getCardsByDeckId,
  logAiUsage,
  createLearningPath,
  getLearningPathsByUserId,
  deleteLearningPath,
} from "../db/queries";
import {
  CardMetadata,
  CardType,
  normalizeCardMetadata,
  normalizeDeckType,
  normalizeLangCode,
  normalizeLevel,
} from "../services/content.service";
import { callOpenRouterJson } from "../services/ai/openrouter.client";
import {
  DocumentParseError,
  extractTextFromFile,
} from "../services/ai/document-parser";
import {
  buildCoachEvaluatePrompt,
  buildExplainCardPrompt,
  buildLearningPathPrompt,
  buildRoleplayPrompt,
  buildSourceTextCardsPrompt,
  buildTopicCardsPrompt,
  DeckAIContext,
  GeneratedFlashcard,
  parseCardsArray,
  parseCoachResponse,
  parseExplainResponse,
  parseLearningPathResponse,
  parsePreviewResponse,
  parseRoleplayResponse,
} from "../services/ai/prompts";
import { logger } from "../logger";
import type {
  AiCoachEvaluateInput,
  AiExplainCardInput,
  AiGenerateInput,
  AiLearningPathInput,
  AiPreviewInput,
  AiRoleplayInput,
  ApplyLearningPathInput,
} from "../shared/schemas";

export type { GeneratedFlashcard };
export type Flashcard = GeneratedFlashcard;

const buildCardMetadata = (card: {
  phonetic?: string;
  partOfSpeech?: string;
  exampleSentence?: string;
  exampleTranslation?: string;
}): CardMetadata => {
  const metadata: CardMetadata = {};
  if (card.phonetic) metadata.phonetic = card.phonetic;
  if (card.partOfSpeech) metadata.partOfSpeech = card.partOfSpeech;
  if (card.exampleSentence) {
    metadata.examples = [
      card.exampleTranslation
        ? {
            sentence: card.exampleSentence,
            translation: card.exampleTranslation,
          }
        : { sentence: card.exampleSentence },
    ];
  }
  return metadata;
};

const toDraftCard = (
  card: GeneratedFlashcard,
  defaultCardType: CardType,
) => ({
  front: card.question,
  back: card.answer,
  cardType: defaultCardType,
  difficulty: "medium" as const,
  hint: card.hint ?? null,
  explanation: card.explanation ?? null,
  metadata: normalizeCardMetadata(buildCardMetadata(card)),
});

const getDeckAIContext = (deck: any): DeckAIContext => ({
  deckType: normalizeDeckType(deck.deck_type),
  sourceLang: deck.source_lang ?? null,
  targetLang: deck.target_lang ?? null,
  level: deck.level ?? null,
});

const mapSavedLearningPath = (row: any) => ({
  id: String(row.id),
  title: row.title,
  goal: row.goal,
  track: normalizeDeckType(row.track),
  sourceLang: row.source_lang ?? null,
  targetLang: row.target_lang ?? null,
  level: row.level ?? null,
  overview: row.overview ?? "",
  modules: Array.isArray(row.modules) ? row.modules : [],
  createdAt: row.created_at ? new Date(row.created_at) : new Date(),
});

// ─── DIRECT GENERATE (BACKWARD COMPATIBLE) ────────────────────────────────────

export const generateCards = async (req: AuthRequest, res: ExpressResponse) => {
  const startedAt = Date.now();
  const requestId = (req as any).id as string | undefined;

  try {
    const userId = req.userId;
    const { deckId, topic, count } = req.body as AiGenerateInput;

    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const countFromTopic = topic.match(/\d+/);
    const requestedCount = count ?? (countFromTopic ? Number(countFromTopic[0]) : 5);
    const cardCount = Math.min(Math.max(requestedCount, 1), 15);

    const deck = await getDeckById(deckId);
    if (!deck || deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden", code: "FORBIDDEN" });
    }

    const context = getDeckAIContext(deck);
    const cardType: CardType =
      context.deckType === "language" ? "vocabulary" : "concept";

    logger.info(
      { requestId, userId, deckId, topic, cardCount, deckType: context.deckType },
      "ai_generation_started",
    );

    const aiResult = await callOpenRouterJson({
      prompt: buildTopicCardsPrompt(topic, cardCount, context),
      maxTokens: Math.min(cardCount * 260, 4000),
      temperature: 0.5,
      requestId,
      parse: (raw) => parseCardsArray(raw, cardCount),
    });

    await logAiUsage({
      userId,
      action: "generate",
      model: aiResult.model,
      promptTokens: aiResult.promptTokens,
      completionTokens: aiResult.completionTokens,
      durationMs: aiResult.durationMs,
    });

    const results = await Promise.allSettled(
      aiResult.data.map(async (card) => {
        const metadata = buildCardMetadata(card);
        const result = await createCard(
          deckId,
          card.question,
          card.answer,
          "medium",
          {
            cardType,
            hint: card.hint ?? null,
            explanation: card.explanation ?? null,
            metadata,
          },
        );
        const fullCard = await getCardById(result.insertId);
        return {
          id: String(result.insertId),
          deckId: String(deckId),
          front: card.question,
          back: card.answer,
          cardType: fullCard?.card_type || cardType,
          hint: fullCard?.hint ?? card.hint ?? null,
          explanation: fullCard?.explanation ?? card.explanation ?? null,
          imageUrl: fullCard?.image_url ?? null,
          audioUrl: fullCard?.audio_url ?? null,
          metadata: normalizeCardMetadata(fullCard?.metadata ?? metadata),
          difficulty: "medium",
          repetitions: 0,
          easeFactor: fullCard?.ease_factor
            ? parseFloat(String(fullCard.ease_factor))
            : 2.5,
          intervalDays: Number(fullCard?.interval_days ?? 0),
          lapses: Number(fullCard?.lapses ?? 0),
          state: fullCard?.state || "new",
          nextReview: fullCard?.next_review
            ? new Date(fullCard.next_review)
            : null,
          createdAt: new Date(),
        };
      }),
    );

    const savedCards = results
      .filter((r): r is PromiseFulfilledResult<any> => r.status === "fulfilled")
      .map((r) => r.value);

    logger.info(
      {
        requestId,
        userId,
        deckId,
        model: aiResult.model,
        requested: cardCount,
        saved: savedCards.length,
        durationMs: Date.now() - startedAt,
      },
      "ai_generation_finished",
    );

    return res.status(201).json({
      message: `Successfully generated ${savedCards.length} cards`,
      requestedCount: cardCount,
      generatedCount: savedCards.length,
      model: aiResult.model,
      cards: savedCards,
    });
  } catch (error: any) {
    logger.error(
      {
        err: error,
        requestId,
        userId: req.userId,
        durationMs: Date.now() - startedAt,
      },
      "ai_generation_failed",
    );
    return res.status(500).json({
      message: "AI service currently unavailable",
      code: "AI_UNAVAILABLE",
      error: error?.message,
    });
  }
};

// ─── MULTI-SOURCE PREVIEW (TOPIC / TEXT / FILE) ───────────────────────────────

export const previewCards = async (req: AuthRequest, res: ExpressResponse) => {
  const startedAt = Date.now();
  const requestId = (req as any).id as string | undefined;

  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const { deckId, mode, topic, sourceText, count } =
      req.body as AiPreviewInput;
    const deck = await getDeckById(deckId);
    if (!deck || deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden", code: "FORBIDDEN" });
    }

    const context = getDeckAIContext(deck);
    const defaultCardType: CardType =
      context.deckType === "language" ? "vocabulary" : "concept";
    const cardCount = Math.min(Math.max(count ?? 5, 1), 15);

    const prompt =
      mode === "text"
        ? buildSourceTextCardsPrompt(sourceText ?? "", cardCount, context)
        : buildTopicCardsPrompt(topic ?? "", cardCount, context);

    const aiResult = await callOpenRouterJson({
      prompt,
      maxTokens: Math.min(cardCount * 300 + 350, 4500),
      temperature: 0.45,
      requestId,
      parse: (raw) => parsePreviewResponse(raw, cardCount),
    });

    await logAiUsage({
      userId,
      action: "preview",
      model: aiResult.model,
      promptTokens: aiResult.promptTokens,
      completionTokens: aiResult.completionTokens,
      durationMs: aiResult.durationMs,
    });

    const cards = aiResult.data.cards.map((c) => toDraftCard(c, defaultCardType));

    return res.json({
      message: `Generated ${cards.length} preview cards`,
      model: aiResult.model,
      summary: aiResult.data.summary,
      cards,
    });
  } catch (error: any) {
    logger.error(
      {
        err: error,
        requestId,
        userId: req.userId,
        durationMs: Date.now() - startedAt,
      },
      "ai_preview_failed",
    );
    return res.status(500).json({
      message: "AI preview failed. Please try again.",
      code: "AI_PREVIEW_FAILED",
      error: error?.message,
    });
  }
};

export const previewCardsFromFile = async (
  req: AuthRequest,
  res: ExpressResponse,
) => {
  const startedAt = Date.now();
  const requestId = (req as any).id as string | undefined;

  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const deckId = Number(req.body?.deckId);
    if (!Number.isInteger(deckId) || deckId <= 0) {
      return res.status(400).json({
        message: "Valid deckId is required",
        code: "INVALID_DECK_ID",
      });
    }

    const rawCount = Number(req.body?.count);
    const cardCount = Number.isFinite(rawCount)
      ? Math.min(Math.max(Math.round(rawCount), 1), 15)
      : 6;

    const file = (req as any).file as Express.Multer.File | undefined;
    if (!file) {
      return res.status(400).json({
        message: "Please choose a .txt, .md, or .pdf file",
        code: "NO_FILE",
      });
    }

    const deck = await getDeckById(deckId);
    if (!deck || deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden", code: "FORBIDDEN" });
    }

    const extracted = extractTextFromFile(
      file.buffer,
      file.mimetype,
      file.originalname,
    );

    const context = getDeckAIContext(deck);
    const defaultCardType: CardType =
      context.deckType === "language" ? "vocabulary" : "concept";

    const aiResult = await callOpenRouterJson({
      prompt: buildSourceTextCardsPrompt(extracted.text, cardCount, context),
      maxTokens: Math.min(cardCount * 300 + 400, 4500),
      temperature: 0.4,
      requestId,
      parse: (raw) => parsePreviewResponse(raw, cardCount),
    });

    await logAiUsage({
      userId,
      action: "preview_file",
      model: aiResult.model,
      promptTokens: aiResult.promptTokens,
      completionTokens: aiResult.completionTokens,
      durationMs: aiResult.durationMs,
    });

    const cards = aiResult.data.cards.map((c) => toDraftCard(c, defaultCardType));

    return res.json({
      message: `Extracted ${cards.length} preview cards from ${file.originalname}`,
      model: aiResult.model,
      fileName: file.originalname,
      fileType: extracted.fileType,
      truncated: extracted.truncated,
      summary: aiResult.data.summary,
      cards,
    });
  } catch (error: any) {
    if (error instanceof DocumentParseError) {
      return res.status(error.status).json({
        message: error.message,
        code: error.code,
      });
    }

    logger.error(
      {
        err: error,
        requestId,
        userId: req.userId,
        durationMs: Date.now() - startedAt,
      },
      "ai_preview_file_failed",
    );
    return res.status(500).json({
      message: "Failed to generate preview cards from file",
      code: "AI_PREVIEW_FILE_FAILED",
      error: error?.message,
    });
  }
};

// ─── ON-CARD AI ASSISTANT ─────────────────────────────────────────────────────

export const explainCard = async (req: AuthRequest, res: ExpressResponse) => {
  const requestId = (req as any).id as string | undefined;

  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const { cardId, style } = req.body as AiExplainCardInput;
    const card = await getCardById(cardId);
    if (!card) {
      return res
        .status(404)
        .json({ message: "Card not found", code: "CARD_NOT_FOUND" });
    }

    const deck = await getDeckById(card.deck_id);
    if (!deck || deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden", code: "FORBIDDEN" });
    }

    const context = getDeckAIContext(deck);
    const aiResult = await callOpenRouterJson({
      prompt: buildExplainCardPrompt(
        {
          front: card.front,
          back: card.back,
          hint: card.hint,
          explanation: card.explanation,
        },
        style,
        context,
      ),
      maxTokens: 1400,
      temperature: 0.5,
      requestId,
      parse: (raw) => parseExplainResponse(raw, style),
    });

    await logAiUsage({
      userId,
      action: "explain",
      model: aiResult.model,
      promptTokens: aiResult.promptTokens,
      completionTokens: aiResult.completionTokens,
      durationMs: aiResult.durationMs,
    });

    return res.json({
      model: aiResult.model,
      ...aiResult.data,
    });
  } catch (error: any) {
    logger.error(
      { err: error, requestId, userId: req.userId },
      "ai_explain_failed",
    );
    return res.status(500).json({
      message: "AI explanation failed. Please try again.",
      code: "AI_EXPLAIN_FAILED",
      error: error?.message,
    });
  }
};

// ─── AI PRACTICE COACH (SENTENCE / FEYNMAN / ROLEPLAY) ─────────────────────────

export const evaluateCoachResponse = async (
  req: AuthRequest,
  res: ExpressResponse,
) => {
  const requestId = (req as any).id as string | undefined;

  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const { cardId, mode, userResponse } = req.body as AiCoachEvaluateInput;
    const card = await getCardById(cardId);
    if (!card) {
      return res
        .status(404)
        .json({ message: "Card not found", code: "CARD_NOT_FOUND" });
    }

    const deck = await getDeckById(card.deck_id);
    if (!deck || deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden", code: "FORBIDDEN" });
    }

    const context = getDeckAIContext(deck);
    const aiResult = await callOpenRouterJson({
      prompt: buildCoachEvaluatePrompt(
        {
          front: card.front,
          back: card.back,
          explanation: card.explanation,
        },
        mode,
        userResponse,
        context,
      ),
      maxTokens: 1200,
      temperature: 0.4,
      requestId,
      parse: (raw) => parseCoachResponse(raw, mode),
    });

    await logAiUsage({
      userId,
      action: "coach",
      model: aiResult.model,
      promptTokens: aiResult.promptTokens,
      completionTokens: aiResult.completionTokens,
      durationMs: aiResult.durationMs,
    });

    return res.json({
      model: aiResult.model,
      ...aiResult.data,
    });
  } catch (error: any) {
    logger.error(
      { err: error, requestId, userId: req.userId },
      "ai_coach_failed",
    );
    return res.status(500).json({
      message: "AI Coach is temporarily unavailable",
      code: "AI_COACH_FAILED",
      error: error?.message,
    });
  }
};

export const roleplayTurn = async (req: AuthRequest, res: ExpressResponse) => {
  const requestId = (req as any).id as string | undefined;

  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const { deckId, scenario, messages } = req.body as AiRoleplayInput;
    const deck = await getDeckById(deckId);
    if (!deck || deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden", code: "FORBIDDEN" });
    }

    const deckCards = (await getCardsByDeckId(deckId)) as Array<{
      front: string;
      back: string;
    }>;

    const aiResult = await callOpenRouterJson({
      prompt: buildRoleplayPrompt(
        {
          name: deck.name,
          topic: deck.topic,
          deckType: normalizeDeckType(deck.deck_type),
          sourceLang: deck.source_lang ?? null,
          targetLang: deck.target_lang ?? null,
          level: deck.level ?? null,
        },
        deckCards,
        scenario ?? "",
        messages ?? [],
      ),
      maxTokens: 1200,
      temperature: 0.6,
      requestId,
      parse: parseRoleplayResponse,
    });

    await logAiUsage({
      userId,
      action: "roleplay",
      model: aiResult.model,
      promptTokens: aiResult.promptTokens,
      completionTokens: aiResult.completionTokens,
      durationMs: aiResult.durationMs,
    });

    return res.json({
      model: aiResult.model,
      ...aiResult.data,
    });
  } catch (error: any) {
    logger.error(
      { err: error, requestId, userId: req.userId },
      "ai_roleplay_failed",
    );
    return res.status(500).json({
      message: "AI Roleplay turn failed. Please try again.",
      code: "AI_ROLEPLAY_FAILED",
      error: error?.message,
    });
  }
};

// ─── AI LEARNING PATH GENERATOR ───────────────────────────────────────────────

export const generateLearningPath = async (
  req: AuthRequest,
  res: ExpressResponse,
) => {
  const requestId = (req as any).id as string | undefined;

  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const { goal, track, sourceLang, targetLang, level, moduleCount } =
      req.body as AiLearningPathInput;

    const count = Math.min(Math.max(moduleCount ?? 4, 2), 6);
    const normalizedTrack = normalizeDeckType(track);

    const aiResult = await callOpenRouterJson({
      prompt: buildLearningPathPrompt({
        goal,
        track: normalizedTrack,
        sourceLang: normalizeLangCode(sourceLang),
        targetLang: normalizeLangCode(targetLang),
        level: normalizeLevel(level),
        moduleCount: count,
      }),
      maxTokens: Math.min(count * 950, 5000),
      temperature: 0.5,
      timeoutMs: 30000,
      requestId,
      parse: (raw) => parseLearningPathResponse(raw, goal, count),
    });

    await logAiUsage({
      userId,
      action: "path",
      model: aiResult.model,
      promptTokens: aiResult.promptTokens,
      completionTokens: aiResult.completionTokens,
      durationMs: aiResult.durationMs,
    });

    const cardType: CardType =
      normalizedTrack === "language" ? "vocabulary" : "concept";

    const path = {
      title: aiResult.data.title,
      goal,
      track: normalizedTrack,
      sourceLang: normalizeLangCode(sourceLang),
      targetLang: normalizeLangCode(targetLang),
      level: normalizeLevel(level),
      overview: aiResult.data.overview,
      modules: aiResult.data.modules.map((m) => ({
        title: m.title,
        topic: m.topic,
        description: m.description,
        objectives: m.objectives,
        cards: m.cards.map((c) => ({
          front: c.question,
          back: c.answer,
          phonetic: c.phonetic,
          partOfSpeech: c.partOfSpeech,
          exampleSentence: c.exampleSentence,
          exampleTranslation: c.exampleTranslation,
          hint: c.hint,
          explanation: c.explanation,
          cardType,
        })),
      })),
    };

    return res.json({
      message: "Learning path generated",
      model: aiResult.model,
      path,
    });
  } catch (error: any) {
    logger.error(
      { err: error, requestId, userId: req.userId },
      "ai_learning_path_failed",
    );
    return res.status(500).json({
      message: "Failed to generate learning path",
      code: "AI_PATH_FAILED",
      error: error?.message,
    });
  }
};

export const applyLearningPath = async (
  req: AuthRequest,
  res: ExpressResponse,
) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const input = req.body as ApplyLearningPathInput;
    const track = normalizeDeckType(input.track);
    const sourceLang = normalizeLangCode(input.sourceLang);
    const targetLang = normalizeLangCode(input.targetLang);
    const level = normalizeLevel(input.level);
    const defaultCardType: CardType =
      track === "language" ? "vocabulary" : "concept";

    const createdDecks: Array<{
      id: string;
      name: string;
      topic: string;
      cardCount: number;
    }> = [];
    const savedModules = [];

    for (const mod of input.modules) {
      const deckRes = await createDeck(
        userId,
        mod.title,
        mod.topic,
        mod.description || input.goal,
        track === "language" ? "blue" : "purple",
        {
          deckType: track,
          sourceLang,
          targetLang,
          level,
          tags: ["learning-path"],
        },
      );

      const deckId = Number(deckRes.insertId);
      const cardItems = (mod.cards ?? []).map((card) => ({
        front: card.front,
        back: card.back,
        difficulty: "medium",
        extras: {
          cardType: defaultCardType,
          hint: card.hint ?? null,
          explanation: card.explanation ?? null,
          metadata: buildCardMetadata(card),
        },
      }));

      const inserted = await createCardsBulk(deckId, cardItems);
      const cardCount = inserted.length;

      createdDecks.push({
        id: String(deckId),
        name: mod.title,
        topic: mod.topic,
        cardCount,
      });

      savedModules.push({
        title: mod.title,
        topic: mod.topic,
        description: mod.description ?? "",
        objectives: mod.objectives ?? [],
        deckId,
        cardCount,
      });
    }

    const savedRow = await createLearningPath({
      userId,
      title: input.title,
      goal: input.goal,
      track,
      sourceLang,
      targetLang,
      level,
      overview: input.overview ?? "",
      modules: savedModules,
    });

    return res.status(201).json({
      message: `Created ${createdDecks.length} decks from learning path`,
      path: mapSavedLearningPath(savedRow),
      decks: createdDecks,
    });
  } catch (error: any) {
    logger.error(
      { err: error, userId: req.userId },
      "apply_learning_path_failed",
    );
    return res.status(500).json({
      message: "Failed to save learning path and create decks",
      code: "APPLY_PATH_FAILED",
      error: error?.message,
    });
  }
};

export const listLearningPaths = async (
  req: AuthRequest,
  res: ExpressResponse,
) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const rows = await getLearningPathsByUserId(userId);
    return res.json({
      message: "Learning paths retrieved",
      paths: rows.map(mapSavedLearningPath),
    });
  } catch (error: any) {
    // Missing table before running Phase 3 migration: return empty list cleanly
    if (error?.code === "42P01") {
      logger.warn({ userId: req.userId }, "learning_paths_table_missing");
      return res.json({
        message: "Learning paths retrieved",
        paths: [],
      });
    }
    logger.error(
      { err: error, userId: req.userId },
      "list_learning_paths_failed",
    );
    return res.status(500).json({
      message: "Failed to load learning paths",
      code: "LIST_PATHS_FAILED",
    });
  }
};

export const removeLearningPath = async (
  req: AuthRequest,
  res: ExpressResponse,
) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const id = Number(req.params.id);
    const deleted = await deleteLearningPath(id, userId);
    if (deleted === 0) {
      return res
        .status(404)
        .json({ message: "Learning path not found", code: "PATH_NOT_FOUND" });
    }

    return res.json({
      message: "Learning path deleted",
      pathId: id,
    });
  } catch (error) {
    logger.error(
      { err: error, userId: req.userId, pathId: req.params.id },
      "delete_learning_path_failed",
    );
    return res.status(500).json({
      message: "Failed to delete learning path",
      code: "DELETE_PATH_FAILED",
    });
  }
};
