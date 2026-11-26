import { Response as ExpressResponse } from "express";
import { AuthRequest } from "../middleware/auth";
import { getDeckById, createCard, getCardById } from "../db/queries";
import {
  CardMetadata,
  CardType,
  DeckType,
  normalizeCardMetadata,
  normalizeDeckType,
  normalizeOptionalText,
} from "../services/content.service";
import { logger } from "../logger";
import type { AiGenerateInput } from "../shared/schemas";

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;

export interface GeneratedFlashcard {
  question: string;
  answer: string;
  phonetic?: string;
  partOfSpeech?: string;
  exampleSentence?: string;
  exampleTranslation?: string;
  hint?: string;
  explanation?: string;
}

export type Flashcard = GeneratedFlashcard;

interface DeckAIContext {
  deckType: DeckType;
  sourceLang?: string | null;
  targetLang?: string | null;
  level?: string | null;
}

// Free models, ordered by reliability. OpenRouter rotates availability, so a
// fallback chain is cheaper (and more resilient) than one paid model.
const FREE_MODELS = [
  "google/gemini-2.0-flash-001",
  "google/gemini-2.0-pro-exp-02-05:free",
  "mistralai/mistral-small-24b-instruct-2501:free",
  "qwen/qwen-2.5-72b-instruct:free",
  "deepseek/deepseek-chat",
] as const;

const fetchWithTimeout = async (
  url: string,
  init: RequestInit,
  timeoutMs = 20000,
) => {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(id);
  }
};

/** Extracts the JSON array from an AI response (models love markdown fences). */
const parseAIResponse = (text: string): GeneratedFlashcard[] => {
  try {
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    const cleanedText = jsonMatch ? jsonMatch[0] : text;
    const parsed = JSON.parse(cleanedText);

    if (!Array.isArray(parsed)) throw new Error("Not an array");

    return parsed
      .map((item: any): GeneratedFlashcard => ({
        question: String(item.question || item.front || "")
          .trim()
          .slice(0, 500),
        answer: String(item.answer || item.back || "")
          .trim()
          .slice(0, 2000),
        phonetic: normalizeOptionalText(item.phonetic, 120) ?? undefined,
        partOfSpeech: normalizeOptionalText(item.partOfSpeech, 40) ?? undefined,
        exampleSentence:
          normalizeOptionalText(item.exampleSentence, 500) ?? undefined,
        exampleTranslation:
          normalizeOptionalText(item.exampleTranslation, 500) ?? undefined,
        hint: normalizeOptionalText(item.hint, 1000) ?? undefined,
        explanation: normalizeOptionalText(item.explanation, 4000) ?? undefined,
      }))
      .filter((card) => card.question && card.answer);
  } catch {
    throw new Error("Failed to parse AI JSON response");
  }
};

const buildPrompt = (
  topic: string,
  count: number,
  context?: DeckAIContext,
): string => {
  if (context?.deckType === "language") {
    const targetLang = context.targetLang || "the target language";
    const sourceLang = context.sourceLang || "Vietnamese or English";
    const levelInfo = context.level ? ` at CEFR level ${context.level}` : "";

    return (
      `You are a language learning flashcard generator. Generate EXACTLY ${count} vocabulary or phrase flashcards about: "${topic}"${levelInfo}.\n` +
      `Target language (front): ${targetLang}. Native/explanation language (back): ${sourceLang}.\n\n` +
      `Rules:\n` +
      `- Return EXACTLY ${count} items — no more, no less.\n` +
      `- Output ONLY a valid JSON array. No markdown code fences, no extra commentary.\n` +
      `- Required fields per item: "question" (word/phrase in ${targetLang}), "answer" (clear translation/meaning in ${sourceLang}).\n` +
      `- Optional helpful fields per item: "phonetic" (IPA or reading), "partOfSpeech" (noun/verb/adjective/phrase), "exampleSentence" (natural sentence in ${targetLang}), "exampleTranslation" (meaning in ${sourceLang}), "hint", "explanation" (short usage note).\n\n` +
      `Generate exactly ${count} flashcards now:`
    );
  }

  const levelInfo = context?.level ? ` for ${context.level} learners` : "";
  return (
    `You are a knowledge flashcard generator. Generate EXACTLY ${count} atomic flashcards about the topic: "${topic}"${levelInfo}.\n\n` +
    `Rules:\n` +
    `- Return EXACTLY ${count} items — no more, no less.\n` +
    `- Output ONLY a valid JSON array. No markdown code fences outside string values, no extra commentary.\n` +
    `- Required fields per item: "question" (clear prompt/concept), "answer" (concise, accurate answer — Markdown or inline code allowed).\n` +
    `- Optional helpful fields per item: "hint" (short memory cue), "explanation" (why it matters or deeper context).\n\n` +
    `Generate exactly ${count} flashcards now:`
  );
};

const generateWithOpenRouter = async (
  topic: string,
  count: number,
  context?: DeckAIContext,
  requestId?: string,
): Promise<{ cards: GeneratedFlashcard[]; model: string }> => {
  if (!OPENROUTER_API_KEY) throw new Error("OPENROUTER_API_KEY missing");

  const prompt = buildPrompt(topic, count, context);
  const maxTokens = Math.min(count * 260, 4000);
  let lastError: unknown;

  for (const model of FREE_MODELS) {
    const startedAt = Date.now();
    try {
      const response = await fetchWithTimeout(
        "https://openrouter.ai/api/v1/chat/completions",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${OPENROUTER_API_KEY}`,
            "Content-Type": "application/json",
            "HTTP-Referer": "https://github.com/huuduy117/project-x",
            "X-Title": "FlashLearn",
          },
          body: JSON.stringify({
            model,
            messages: [{ role: "user", content: prompt }],
            temperature: 0.5,
            max_tokens: maxTokens,
          }),
        },
      );

      const durationMs = Date.now() - startedAt;

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        logger.warn(
          {
            requestId,
            model,
            durationMs,
            status: response.status,
            reason: (errorData as any)?.error?.message,
          },
          "ai_model_failed",
        );
        continue;
      }

      const data: any = await response.json();
      const content = data?.choices?.[0]?.message?.content;
      if (!content) {
        logger.warn(
          { requestId, model, durationMs },
          "ai_model_empty_response",
        );
        continue;
      }

      const cards = parseAIResponse(content).slice(0, count);

      // Per-model latency: useful for spotting a slow/rate-limited provider.
      logger.info(
        {
          requestId,
          model,
          durationMs,
          requested: count,
          returned: cards.length,
          promptTokens: data?.usage?.prompt_tokens,
          completionTokens: data?.usage?.completion_tokens,
          ok: true,
        },
        "ai_model_success",
      );

      return { cards, model };
    } catch (error: any) {
      lastError = error;
      logger.warn(
        {
          requestId,
          model,
          durationMs: Date.now() - startedAt,
          reason: error?.name === "AbortError" ? "timeout" : error?.message,
        },
        "ai_model_error",
      );
    }
  }

  throw new Error(
    lastError instanceof Error
      ? lastError.message
      : "All free models exhausted or failed",
  );
};

export const generateCards = async (req: AuthRequest, res: ExpressResponse) => {
  const startedAt = Date.now();
  const requestId = (req as any).id as string | undefined;

  try {
    const userId = req.userId;
    const { deckId, topic, count } = req.body as AiGenerateInput;

    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    // Backwards compatibility: older clients embed the count in the topic text
    // (e.g. "photosynthesis 10 cards").
    const countFromTopic = topic.match(/\d+/);
    const requestedCount = count ?? (countFromTopic ? Number(countFromTopic[0]) : 5);
    const cardCount = Math.min(Math.max(requestedCount, 1), 15);

    const deck = await getDeckById(deckId);
    if (!deck || deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden", code: "FORBIDDEN" });
    }

    const deckType = normalizeDeckType(deck.deck_type);
    const cardType: CardType =
      deckType === "language" ? "vocabulary" : "concept";

    logger.info(
      { requestId, userId, deckId, topic, cardCount, deckType },
      "ai_generation_started",
    );

    const { cards: generatedCards, model } = await generateWithOpenRouter(
      topic,
      cardCount,
      {
        deckType,
        sourceLang: deck.source_lang ?? null,
        targetLang: deck.target_lang ?? null,
        level: deck.level ?? null,
      },
      requestId,
    );

    const results = await Promise.allSettled(
      generatedCards.map(async (card) => {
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
        model,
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
      model,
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
      // Kept for backwards compatibility with the existing frontend toast.
      error: error?.message,
    });
  }
};
