import { Response as ExpressResponse } from "express";
import { AuthRequest } from "../middleware/auth";
import { getDeckById, createCard, getCardById } from "../db/queries";

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;

export type Flashcard = {
  question: string;
  answer: string;
};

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
const parseAIResponse = (text: string): Flashcard[] => {
  try {
    // Tìm đoạn nằm giữa [ và ] để lấy mảng JSON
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
  } catch (e) {
    throw new Error("Failed to parse AI JSON response");
  }
};

/**
 * Hàm gọi OpenRouter với cơ chế thử lại trên nhiều model khác nhau.
 * FIX: prompt rõ ràng hơn, max_tokens theo count, slice kết quả về đúng số lượng.
 */
const generateWithOpenRouter = async (
  topic: string,
  count: number,
): Promise<Flashcard[]> => {
  if (!OPENROUTER_API_KEY) throw new Error("OPENROUTER_API_KEY missing");

  // Prompt mạnh hơn: nêu EXACTLY nhiều lần, cấm sai số
  const prompt =
    `You are a flashcard generator. Generate EXACTLY ${count} flashcards about the topic: "${topic}".\n\n` +
    `Rules:\n` +
    `- Return EXACTLY ${count} items — no more, no less.\n` +
    `- Output ONLY a valid JSON array. No markdown, no explanation, no code fences.\n` +
    `- Each item must have exactly two string fields: "question" and "answer".\n\n` +
    `Example format (do not copy, generate real content):\n` +
    `[{"question": "What is X?", "answer": "X is ..."}]\n\n` +
    `Generate exactly ${count} flashcards now:`;

  // ~200 tokens per card để đảm bảo AI không bị cắt giữa chừng
  const maxTokens = Math.min(count * 200, 4000);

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
    if (!deckId || !topic)
      return res
        .status(400)
        .json({ message: "Missing fields: deckId and topic are required" });

    // Parse count: ưu tiên body.count, fallback tìm số trong topic, fallback 5
    let finalCount = parseInt(count);
    if (isNaN(finalCount) || finalCount <= 0) {
      const match = topic.match(/\d+/);
      finalCount = match ? parseInt(match[0]) : 5;
    }
    // Clamp: tối thiểu 1, tối đa 15
    const cardCount = Math.min(Math.max(finalCount, 1), 15);
    console.info(
      `[AI] Generating ${cardCount} cards for topic: "${topic}" (deck ${deckId})`,
    );

    const deck = await getDeckById(parseInt(deckId));
    if (!deck || deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden" });
    }

    const generatedCards = await generateWithOpenRouter(
      topic.trim(),
      cardCount,
    );

    // Lưu vào DB và giữ lại nội dung để trả về frontend
    const results = await Promise.allSettled(
      generatedCards.map(async (card) => {
        const result = await createCard(
          parseInt(deckId),
          card.question,
          card.answer,
          "medium",
        );
        const cardId = (result as any).insertId;
        // Fetch the full card data including ease_factor and next_review
        const fullCard = await getCardById(cardId);
        return {
          id: String(cardId),
          deckId: String(parseInt(deckId)),
          front: card.question,
          back: card.answer,
          difficulty: "medium",
          repetitions: 0,
          easeFactor: fullCard?.ease_factor
            ? parseFloat(String(fullCard.ease_factor))
            : 2.5,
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
