import { Response as ExpressResponse } from "express";
import { AuthRequest } from "../middleware/auth";
import { getDeckById, createCard, getCardById } from "../db/queries";
import { logger } from "../logger";
import type { AiGenerateInput } from "../shared/schemas";

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;

export type Flashcard = {
  question: string;
  answer: string;
};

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
const parseAIResponse = (text: string): Flashcard[] => {
  try {
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    const cleanedText = jsonMatch ? jsonMatch[0] : text;
    const parsed = JSON.parse(cleanedText);

    if (!Array.isArray(parsed)) throw new Error("Not an array");

    return parsed
      .map((item: any) => ({
        question: String(item.question || item.front || "")
          .trim()
          .slice(0, 500),
        answer: String(item.answer || item.back || "")
          .trim()
          .slice(0, 2000),
      }))
      .filter((card) => card.question && card.answer);
  } catch {
    throw new Error("Failed to parse AI JSON response");
  }
};

const generateWithOpenRouter = async (
  topic: string,
  count: number,
  requestId?: string,
): Promise<{ cards: Flashcard[]; model: string }> => {
  if (!OPENROUTER_API_KEY) throw new Error("OPENROUTER_API_KEY missing");

  const prompt =
    `You are a flashcard generator. Generate EXACTLY ${count} flashcards about the topic: "${topic}".\n\n` +
    `Rules:\n` +
    `- Return EXACTLY ${count} items — no more, no less.\n` +
    `- Output ONLY a valid JSON array. No markdown, no explanation, no code fences.\n` +
    `- Each item must have exactly two string fields: "question" and "answer".\n\n` +
    `Example format (do not copy, generate real content):\n` +
    `[{"question": "What is X?", "answer": "X is ..."}]\n\n` +
    `Generate exactly ${count} flashcards now:`;

  const maxTokens = Math.min(count * 200, 4000);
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

    logger.info(
      { requestId, userId, deckId, topic, cardCount },
      "ai_generation_started",
    );

    const { cards: generatedCards, model } = await generateWithOpenRouter(
      topic,
      cardCount,
      requestId,
    );

    const results = await Promise.allSettled(
      generatedCards.map(async (card) => {
        const result = await createCard(
          deckId,
          card.question,
          card.answer,
          "medium",
        );
        const fullCard = await getCardById(result.insertId);
        return {
          id: String(result.insertId),
          deckId: String(deckId),
          front: card.question,
          back: card.answer,
          difficulty: "medium",
          repetitions: 0,
          easeFactor: fullCard?.ease_factor
            ? parseFloat(String(fullCard.ease_factor))
            : 2.5,
          intervalDays: 0,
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
