import { logger } from "../../logger";

export const FREE_MODELS = [
  "google/gemini-2.0-flash-001",
  "google/gemini-2.0-pro-exp-02-05:free",
  "mistralai/mistral-small-24b-instruct-2501:free",
  "qwen/qwen-2.5-72b-instruct:free",
  "deepseek/deepseek-chat",
] as const;

export interface OpenRouterJsonOptions<T> {
  prompt: string;
  systemPrompt?: string;
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
  requestId?: string;
  parse: (raw: unknown) => T;
}

export interface OpenRouterJsonResponse<T> {
  data: T;
  model: string;
  promptTokens: number | null;
  completionTokens: number | null;
  durationMs: number;
}

const fetchWithTimeout = async (
  url: string,
  init: RequestInit,
  timeoutMs = 25000,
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
 * Finds the first balanced JSON object or array inside an AI text response,
 * stripping markdown code fences and ignoring surrounding prose while
 * respecting string literals and backslash escapes.
 */
export function extractJsonValue(text: string): unknown {
  if (!text || typeof text !== "string") {
    throw new Error("Empty AI response");
  }

  let candidate = text.trim();
  const fenceMatch = candidate.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    candidate = fenceMatch[1].trim();
  }

  // Fast path: the response is already valid JSON.
  try {
    return JSON.parse(candidate);
  } catch {
    // Fall through to balanced scan.
  }

  const startObj = candidate.indexOf("{");
  const startArr = candidate.indexOf("[");
  if (startObj === -1 && startArr === -1) {
    throw new Error("No JSON structure found in AI response");
  }

  const start =
    startObj === -1
      ? startArr
      : startArr === -1
        ? startObj
        : Math.min(startObj, startArr);

  const openChar = candidate[start];
  const closeChar = openChar === "{" ? "}" : "]";

  let depth = 0;
  let inString = false;
  let escapeNext = false;

  for (let i = start; i < candidate.length; i++) {
    const ch = candidate[i];
    if (escapeNext) {
      escapeNext = false;
      continue;
    }
    if (ch === "\\" && inString) {
      escapeNext = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;

    if (ch === openChar) {
      depth++;
    } else if (ch === closeChar) {
      depth--;
      if (depth === 0) {
        const slice = candidate.slice(start, i + 1);
        return JSON.parse(slice);
      }
    }
  }

  throw new Error("Unbalanced JSON in AI response");
}

export async function callOpenRouterJson<T>(
  options: OpenRouterJsonOptions<T>,
): Promise<OpenRouterJsonResponse<T>> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY missing");
  }

  const {
    prompt,
    systemPrompt,
    maxTokens = 2500,
    temperature = 0.45,
    timeoutMs = 25000,
    requestId,
    parse,
  } = options;

  const messages: Array<{ role: "system" | "user"; content: string }> = [];
  if (systemPrompt) {
    messages.push({ role: "system", content: systemPrompt });
  }
  messages.push({ role: "user", content: prompt });

  let lastError: unknown;

  for (const model of FREE_MODELS) {
    const startedAt = Date.now();
    try {
      const response = await fetchWithTimeout(
        "https://openrouter.ai/api/v1/chat/completions",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
            "HTTP-Referer": "https://github.com/huuduy117/project-x",
            "X-Title": "FlashLearn",
          },
          body: JSON.stringify({
            model,
            messages,
            temperature,
            max_tokens: maxTokens,
          }),
        },
        timeoutMs,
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
        lastError = new Error(
          (errorData as any)?.error?.message || `HTTP ${response.status}`,
        );
        continue;
      }

      const rawResponse: any = await response.json();
      const content = rawResponse?.choices?.[0]?.message?.content;
      if (!content || typeof content !== "string") {
        logger.warn(
          { requestId, model, durationMs },
          "ai_model_empty_response",
        );
        lastError = new Error("AI model returned an empty response");
        continue;
      }

      const extracted = extractJsonValue(content);
      const parsed = parse(extracted);

      const promptTokens =
        typeof rawResponse?.usage?.prompt_tokens === "number"
          ? rawResponse.usage.prompt_tokens
          : null;
      const completionTokens =
        typeof rawResponse?.usage?.completion_tokens === "number"
          ? rawResponse.usage.completion_tokens
          : null;

      logger.info(
        {
          requestId,
          model,
          durationMs,
          promptTokens,
          completionTokens,
          ok: true,
        },
        "ai_model_success",
      );

      return {
        data: parsed,
        model,
        promptTokens,
        completionTokens,
        durationMs,
      };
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
}
