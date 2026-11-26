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

// Danh sách các model Free chất lượng nhất hiện nay trên OpenRouter
const FREE_MODELS = [
  "google/gemini-2.0-flash-001", // Ổn định nhất
  "google/gemini-2.0-pro-exp-02-05:free", // Rất thông minh
  "mistralai/mistral-small-24b-instruct-2501:free", // Mới và nhanh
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

/**
 * Làm sạch và trích xuất JSON từ chuỗi phản hồi của AI
 */
const parseAIResponse = (text: string): GeneratedFlashcard[] => {
  try {
    // Tìm đoạn nằm giữa [ và ] để lấy mảng JSON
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
  } catch (e) {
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

/**
 * Hàm gọi OpenRouter với cơ chế thử lại trên nhiều model khác nhau.
 * FIX: prompt rõ ràng hơn, max_tokens theo count, slice kết quả về đúng số lượng.
 */
const generateWithOpenRouter = async (
  topic: string,
  count: number,
  context?: DeckAIContext,
): Promise<GeneratedFlashcard[]> => {
  if (!OPENROUTER_API_KEY) throw new Error("OPENROUTER_API_KEY missing");

  const prompt = buildPrompt(topic, count, context);

  // ~260 tokens per card để đủ chỗ cho phonetic/example/explanation
  const maxTokens = Math.min(count * 260, 4000);

  let lastError: any;

  for (const model of FREE_MODELS) {
    try {
      console.info(
        `[AI] Trying model: ${model} | count=${count} | maxTokens=${maxTokens}`,
      );
      const response = await fetchWithTimeout(
        "https://openrouter.ai/api/v1/chat/completions",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${OPENROUTER_API_KEY}`,
            "Content-Type": "application/json",
            "HTTP-Referer": "http://localhost:3000",
            "X-Title": "Flashcard Generator",
          },
          body: JSON.stringify({
            model,
            messages: [{ role: "user", content: prompt }],
            temperature: 0.5, // Thấp hơn = output cấu trúc hơn
            max_tokens: maxTokens,
          }),
        },
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.warn(
          `[AI] ${model} failed:`,
          (errorData as any).error?.message || response.statusText,
        );
        continue;
      }

      const data = await response.json();
      const err = data as any;
      if (
        err?.error?.code === "insufficient_quota" ||
        err?.error?.type === "insufficient_quota"
      ) {
        console.log(
          "[AI Controller] OpenAI quota exceeded. Disabling OpenAI for this session.",
        );
        continue;
      }

      const content = (data as any).choices?.[0]?.message?.content;
      if (!content) {
        console.warn(`[AI] ${model} returned empty content`);
        continue;
      }

      const cards = parseAIResponse(content);
      console.info(
        `[AI] ${model} parsed ${cards.length} cards (requested ${count})`,
      );

      // Enforce exact count: cắt nếu AI trả về quá nhiều
      const finalCards = cards.slice(0, count);
      console.info(`[AI] Returning ${finalCards.length} cards after slice`);
      return finalCards;
    } catch (err: any) {
      lastError = err;
      console.error(`[AI] Error with ${model}:`, err.message);
    }
  }

  throw new Error(lastError?.message || "All free models exhausted or failed");
};

/**
 * Controller chính
 */
export const generateCards = async (req: AuthRequest, res: ExpressResponse) => {
  try {
    const { userId } = req;
    const { deckId, topic, count } = req.body;

    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const parsedDeckId = Number(deckId);
    if (!Number.isInteger(parsedDeckId) || parsedDeckId <= 0) {
      return res.status(400).json({ message: "Invalid deckId" });
    }

    if (typeof topic !== "string") {
      return res
        .status(400)
        .json({ message: "Topic must be a non-empty string" });
    }

    const trimmedTopic = topic.trim();
    if (trimmedTopic.length < 2 || trimmedTopic.length > 500) {
      return res
        .status(400)
        .json({ message: "Topic must be between 2 and 500 characters" });
    }

    // Parse count: ưu tiên body.count, fallback tìm số trong topic, fallback 5
    let finalCount = parseInt(count);
    if (isNaN(finalCount) || finalCount <= 0) {
      const match = trimmedTopic.match(/\d+/);
      finalCount = match ? parseInt(match[0]) : 5;
    }
    // Clamp: tối thiểu 1, tối đa 15
    const cardCount = Math.min(Math.max(finalCount, 1), 15);
    console.info(
      `[AI] Generating ${cardCount} cards for topic: "${trimmedTopic}" (deck ${parsedDeckId})`,
    );

    const deck = await getDeckById(parsedDeckId);
    if (!deck || deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden" });
    }

    const deckType = normalizeDeckType(deck.deck_type);
    const cardType: CardType =
      deckType === "language" ? "vocabulary" : "concept";

    const generatedCards = await generateWithOpenRouter(
      trimmedTopic,
      cardCount,
      {
        deckType,
        sourceLang: deck.source_lang ?? null,
        targetLang: deck.target_lang ?? null,
        level: deck.level ?? null,
      },
    );

    // Lưu vào DB và giữ lại nội dung để trả về frontend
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
          parsedDeckId,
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
        const cardId = (result as any).insertId;
        // Fetch the full card data including ease_factor and next_review
        const fullCard = await getCardById(cardId);
        return {
          id: String(cardId),
          deckId: String(parsedDeckId),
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

    console.info(
      `[AI] Saved ${savedCards.length}/${cardCount} requested cards to DB`,
    );

    return res.status(201).json({
      message: `Successfully generated ${savedCards.length} cards`,
      requestedCount: cardCount,
      generatedCount: savedCards.length,
      cards: savedCards,
    });
  } catch (error: any) {
    console.error("Generate cards error:", error);
    return res.status(500).json({
      message: "AI service currently unavailable",
      error: error.message,
    });
  }
};
