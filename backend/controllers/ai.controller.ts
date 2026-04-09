import { Response as ExpressResponse } from "express";
import { AuthRequest } from "../middleware/auth";
import { getDeckById, createCard } from "../db/queries";

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;

export type Flashcard = {
  question: string;
  answer: string;
};

// Danh sách các model Free chất lượng nhất hiện nay trên OpenRouter
const FREE_MODELS = [
  "google/gemini-2.0-flash-001",           // Ổn định nhất
  "google/gemini-2.0-pro-exp-02-05:free",  // Rất thông minh
  "mistralai/mistral-small-24b-instruct-2501:free", // Mới và nhanh
  "deepseek/deepseek-chat",                // Nếu bạn có nạp ít tiền (hoặc check bản free nếu có)
  "qwen/qwen-2.5-72b-instruct:free",
] as const;

const fetchWithTimeout = async (url: string, init: RequestInit, timeoutMs = 15000) => {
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

    return parsed.map((item: any) => ({
      question: String(item.question || item.front || "").trim().slice(0, 500),
      answer: String(item.answer || item.back || "").trim().slice(0, 2000),
    })).filter(card => card.question && card.answer);
  } catch (e) {
    throw new Error("Failed to parse AI JSON response");
  }
};

/**
 * Hàm gọi OpenRouter với cơ chế thử lại trên nhiều model khác nhau
 */
const generateWithOpenRouter = async (topic: string, count: number): Promise<Flashcard[]> => {
  if (!OPENROUTER_API_KEY) throw new Error("OPENROUTER_API_KEY missing");

  const prompt = `Create ${count} flashcards about "${topic}". 
    Return ONLY a JSON array: [{"question": "...", "answer": "..."}]. 
    No explanations or markdown blocks.`;

  let lastError: any;

  for (const model of FREE_MODELS) {
    try {
      console.info(`Attempting with: ${model}`);
      const response = await fetchWithTimeout("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${OPENROUTER_API_KEY}`,
          "Content-Type": "application/json",
          "HTTP-Referer": "http://localhost:3000", // Thay bằng domain thật khi deploy
          "X-Title": "Flashcard Generator",
        },
        body: JSON.stringify({
          model,
          messages: [{ role: "user", content: prompt }],
          temperature: 0.7,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.warn(`${model} failed:`, errorData.error?.message || response.statusText);
        continue; 
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content;
      if (!content) continue;

      return parseAIResponse(content);
    } catch (err: any) {
      lastError = err;
      console.error(`Error with ${model}:`, err.message);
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
    if (!deckId || !topic) return res.status(400).json({ message: "Missing fields" });

    // TỐI ƯU: Nếu count không có trong body, thử tìm số trong chuỗi topic
    let finalCount = parseInt(count);
    if (isNaN(finalCount)) {
      const match = topic.match(/\d+/); // Tìm số trong câu "Create 8 cards..."
      finalCount = match ? parseInt(match[0]) : 5; 
    }
    const cardCount = Math.min(Math.max(finalCount, 1), 15);

    const deck = await getDeckById(parseInt(deckId));
    if (!deck || deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden" });
    }

    const generatedCards = await generateWithOpenRouter(topic.trim(), cardCount);

    // TỐI ƯU: Lưu vào DB và giữ lại nội dung để trả về frontend
    const results = await Promise.allSettled(
      generatedCards.map(async (card) => {
        const result = await createCard(parseInt(deckId), card.question, card.answer, "medium");
        return {
          id: (result as any).insertId,
          front: card.question, // Lấy từ object card hiện tại
          back: card.answer     // Lấy từ object card hiện tại
        };
      })
    );

    const savedCards = results
      .filter((r): r is PromiseFulfilledResult<any> => r.status === "fulfilled")
      .map(r => r.value);

    return res.status(201).json({
      message: `Successfully generated ${savedCards.length} cards`,
      cards: savedCards, // Bây giờ sẽ có đầy đủ front/back
    });

  } catch (error: any) {
    console.error("Generate cards error:", error);
    return res.status(500).json({
      message: "AI service currently unavailable",
      error: error.message
    });
  }
};