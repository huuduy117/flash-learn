import { Response as ExpressResponse } from "express";
import { AuthRequest } from "../middleware/auth";
import { getDeckById, createCard } from "../db/queries";

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const OPENAI_RETRY_COUNT = 1;

export type Flashcard = {
  question: string;
  answer: string;
};

// Optimization: cache quota status to avoid retrying dead providers
let openAIQuotaExhausted = false;
let geminiQuotaExhausted = false;

// OpenRouter free models to try in order (rotates on 404/failure)
const OPENROUTER_MODELS = [
  "qwen/qwen3.6-plus:free",
  "meta-llama/llama-3.3-70b-instruct:free",
  "nvidia/llama-3.1-nemotron-70b-instruct:free",
];

const fetchWithTimeout = async (
  input: string,
  init: RequestInit,
  timeoutMs: number = 10000,
): Promise<globalThis.Response> => {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(id);
  }
};

const isQuotaError = (error: any): boolean => {
  if (!error) return false;
  const m = String(error.message || "").toLowerCase();
  const code = error.status || error.response?.status;

  if (code === 429 && m.includes("insufficient_quota")) return true;
  if (code === 429 && m.includes("quota")) return true;
  if (m === "insufficient_quota" || m.includes("quota exceeded")) return true;
  return false;
};

const parseFlashcards = (raw: any[]): Flashcard[] => {
  if (!Array.isArray(raw)) {
    throw new Error("AI response is not a valid array");
  }

  return raw.map((item, idx) => {
    if (!item || typeof item !== "object") {
      throw new Error(`Card ${idx} is not an object`);
    }
    const question = String(item.question ?? item.front ?? "").trim();
    const answer = String(item.answer ?? item.back ?? "").trim();

    if (!question || !answer) {
      throw new Error(`Card ${idx} missing question or answer`);
    }

    if (question.length > 500 || answer.length > 2000) {
      throw new Error(`Card ${idx} exceeds length limits`);
    }

    return {
      question,
      answer,
    };
  });
};

const normalizeAIText = (text: string): string =>
  text.replace(/```(?:json)?\s*/g, "").trim();

const basePrompt = (topic: string, count: number): string =>
  `Create ${count} flashcards about "${topic}".

Return ONLY valid JSON array like:
[
  {"question": "...", "answer": "..."}
]

No explanation, no markdown.`;
const generateWithOpenAI = async (
  topic: string,
  count: number,
): Promise<Flashcard[]> => {
  if (!OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is not configured");
  }

  console.info("Using OpenAI...");

  let response;
  try {
    response = await fetchWithTimeout(
      "https://api.openai.com/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: "gpt-3.5-turbo",
          messages: [
            {
              role: "system",
              content:
                "You are an expert educational content creator specializing in high-quality flashcards.",
            },
            { role: "user", content: basePrompt(topic, count) },
          ],
          temperature: 0.7,
          max_tokens: 1600,
          top_p: 0.9,
        }),
      },
      10000,
    );
  } catch (error: any) {
    throw new Error(`OpenAI network/timeout error: ${error.message}`);
  }

  if (!response.ok) {
    let errText = "Unknown error";
    try {
      errText = await response.text();
    } catch (e) {}

    let details = "Unknown error";
    let isQuota = false;
    try {
      const parsed = JSON.parse(errText);
      details = parsed.error?.message || errText.slice(0, 100);
      if (parsed.error?.code === "insufficient_quota") {
        isQuota = true;
      }
    } catch {
      details = errText.slice(0, 100);
    }

    const errObj = new Error(
      isQuota
        ? "insufficient_quota"
        : `OpenAI API error (${response.status}): ${details}`,
    );
    (errObj as any).status = response.status;
    throw errObj;
  }

  const data = (await response.json().catch(() => null)) as any;
  const raw = String(data?.choices?.[0]?.message?.content ?? "").trim();
  const sanitized = normalizeAIText(raw);
  let parsed;
  try {
    parsed = JSON.parse(sanitized);
  } catch (parseErr: any) {
    throw new Error(`OpenAI parse error: ${parseErr.message}`);
  }

  return parseFlashcards(parsed);
};

const generateWithOpenRouter = async (
  topic: string,
  count: number,
): Promise<Flashcard[]> => {
  if (!process.env.OPENROUTER_API_KEY) {
    throw new Error("OPENROUTER_API_KEY is not configured");
  }

  // Try each model in the list until one works
  let lastError: Error | null = null;
  for (const model of OPENROUTER_MODELS) {
    console.info(`Using OpenRouter (${model})...`);

    try {
      const response = await fetchWithTimeout(
        "https://openrouter.ai/api/v1/chat/completions",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
            "Content-Type": "application/json",
            "HTTP-Referer": "http://localhost:3000",
            "X-Title": "flashcard-app",
          },
          body: JSON.stringify({
            model,
            messages: [
              {
                role: "user",
                content: basePrompt(topic, count),
              },
            ],
          }),
        },
        15000,
      );

      if (!response.ok) {
        const errText = await response.text();
        console.warn(`OpenRouter ${model} failed:`, errText);
        lastError = new Error(errText);
        continue; // try next model
      }

      const data = await response.json();
      const raw = data.choices?.[0]?.message?.content || "";
      const parsed = JSON.parse(normalizeAIText(raw));
      console.info(`OpenRouter success (${model})`);
      return parseFlashcards(parsed);
    } catch (error: any) {
      console.warn(`OpenRouter ${model} error:`, error.message);
      lastError = error;
      continue; // try next model
    }
  }

  throw lastError || new Error("All OpenRouter models failed");
};

const generateWithGemini = async (
  topic: string,
  count: number,
): Promise<Flashcard[]> => {
  if (!GEMINI_API_KEY) {
    console.info("Gemini failed");
    throw new Error("GEMINI_API_KEY is not configured");
  }

  console.info("Using Gemini...");

  let response;
  try {
    response = await fetchWithTimeout(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: basePrompt(topic, count),
                },
              ],
            },
          ],
          generationConfig: {
            maxOutputTokens: 1600,
            temperature: 0.7,
            topP: 0.9,
          },
        }),
      },
      10000,
    );
  } catch (error: any) {
    console.info("Gemini failed");
    throw new Error(`Gemini network/timeout error: ${error.message}`);
  }

  if (!response.ok) {
    console.info("Gemini failed");
    let details = "Unknown error";
    try {
      const errText = await response.text();
      const parsed = JSON.parse(errText);
      details = parsed.error?.message || errText.slice(0, 100);
    } catch {
      details = "Could not parse error";
    }
    throw new Error(`Gemini API error (${response.status}): ${details}`);
  }

  const data = (await response.json().catch(() => null)) as any;
  const raw = String(
    data?.candidates?.[0]?.content?.parts?.[0]?.text ??
      data?.text ??
      data?.output_text ??
      "",
  ).trim();

  const sanitized = normalizeAIText(raw);
  let parsed;
  try {
    parsed = JSON.parse(sanitized);
  } catch (parseErr: any) {
    console.info("Gemini failed");
    throw new Error(`Gemini parse error: ${parseErr.message}`);
  }

  try {
    const cards = parseFlashcards(parsed);
    console.info("Gemini success");
    return cards;
  } catch (error: any) {
    console.info("Gemini failed");
    throw new Error(`Gemini parse Flashcards error: ${error.message}`);
  }
};

const generateCardsWithAI = async (
  topic: string,
  count: number = 5,
): Promise<Flashcard[]> => {
  const errors: string[] = [];

  // 1. Try OpenAI (skip if quota exhausted)
  if (openAIQuotaExhausted) {
    console.info("OpenAI skipped (quota exceeded)");
  } else {
    try {
      return await generateWithOpenAI(topic, count);
    } catch (error: any) {
      if (isQuotaError(error) || error.message === "insufficient_quota") {
        openAIQuotaExhausted = true;
        console.info("OpenAI quota exhausted — cached");
      } else {
        console.info("OpenAI failed:", error.message);
      }
      errors.push(`OpenAI: ${error.message}`);
    }
  }

  // 2. Try OpenRouter (multiple models)
  try {
    return await generateWithOpenRouter(topic, count);
  } catch (error: any) {
    console.info("OpenRouter all models failed");
    errors.push(`OpenRouter: ${error.message}`);
  }

  // 3. Fallback → Gemini (skip if quota exhausted)
  if (geminiQuotaExhausted) {
    console.info("Gemini skipped (quota exceeded)");
  } else {
    try {
      console.info("Fallback → Gemini...");
      return await generateWithGemini(topic, count);
    } catch (error: any) {
      if (error.message?.includes("429") || error.message?.includes("quota")) {
        geminiQuotaExhausted = true;
        console.info("Gemini quota exhausted — cached");
      }
      errors.push(`Gemini: ${error.message}`);
    }
  }

  throw new Error(`All AI providers failed:\n${errors.join("\n")}`);
};

export const generateCards = async (req: AuthRequest, res: ExpressResponse) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const { deckId, topic, count } = req.body;

    // Validation
    if (!deckId || !topic) {
      return res.status(400).json({
        message: "Deck ID and topic are required",
        code: "MISSING_FIELDS",
      });
    }

    if (typeof topic !== "string" || topic.trim().length === 0) {
      return res.status(400).json({
        message: "Topic must be a non-empty string",
        code: "INVALID_TOPIC",
      });
    }

    if (topic.length > 200) {
      return res.status(400).json({
        message: "Topic too long (max 200 characters)",
        code: "TOPIC_TOO_LONG",
      });
    }

    const cardCount = Math.min(Math.max(parseInt(count) || 5, 1), 20); // 1-20 cards

    // Verify deck ownership
    const deck = await getDeckById(parseInt(deckId));
    if (!deck || deck.user_id !== userId) {
      return res.status(403).json({
        message: "Forbidden - you do not own this deck",
        code: "FORBIDDEN",
      });
    }

    // Generate cards with AI
    let generatedCards: Flashcard[];
    try {
      generatedCards = await generateCardsWithAI(topic.trim(), cardCount);
    } catch (error: any) {
      console.error("AI generation error:", error);
      return res.status(503).json({
        message: "Failed to generate cards with AI. Please try again later.",
        code: "AI_ERROR",
        details: error.message,
      });
    }

    // Insert cards into database
    const cards = [];
    for (const card of generatedCards) {
      try {
        const result = await createCard(
          parseInt(deckId),
          card.question,
          card.answer,
          "medium",
        );
        cards.push({
          id: (result as any).insertId,
          deckId: parseInt(deckId),
          front: card.question,
          back: card.answer,
          difficulty: "medium",
        });
      } catch (dbError) {
        console.error("Failed to create card:", dbError);
        // Continue with other cards
      }
    }

    if (cards.length === 0) {
      return res.status(500).json({
        message: "Failed to save generated cards to database",
        code: "DB_ERROR",
      });
    }

    return res.status(201).json({
      message: `Successfully generated and created ${cards.length} cards`,
      code: "SUCCESS",
      cards,
      generatedCount: cards.length,
      requestedCount: cardCount,
    });
  } catch (error) {
    console.error("Generate cards error:", error);
    return res.status(500).json({
      message: "Failed to generate cards",
      code: "INTERNAL_ERROR",
      error: process.env.NODE_ENV === "development" ? error : undefined,
    });
  }
};
