import { DeckType, normalizeOptionalText } from "../content.service";
import type {
  AiCoachModeInput,
  AiExplainStyleInput,
} from "../../shared/schemas";

export interface DeckAIContext {
  deckType: DeckType;
  sourceLang?: string | null;
  targetLang?: string | null;
  level?: string | null;
}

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

export interface PreviewCardsResult {
  summary: string;
  cards: GeneratedFlashcard[];
}

export interface CardExplanationResult {
  style: AiExplainStyleInput;
  title: string;
  explanation: string;
  keyPoints: string[];
  examples: string[];
}

export interface CoachEvaluationResult {
  mode: AiCoachModeInput;
  score: number;
  verdict: "excellent" | "good" | "needs_work";
  strengths: string[];
  improvements: string[];
  correctedOrIdeal: string;
  tips: string[];
}

export interface RoleplaySuggestedCard {
  front: string;
  back: string;
  phonetic?: string;
  exampleSentence?: string;
}

export interface RoleplayTurnResult {
  reply: string;
  translation?: string;
  feedback?: string;
  suggestedCards: RoleplaySuggestedCard[];
}

export interface GeneratedLearningPathModule {
  title: string;
  topic: string;
  description: string;
  objectives: string[];
  cards: GeneratedFlashcard[];
}

export interface GeneratedLearningPath {
  title: string;
  overview: string;
  modules: GeneratedLearningPathModule[];
}

const mapCardItem = (item: any): GeneratedFlashcard | null => {
  if (!item || typeof item !== "object") return null;
  const question = String(item.question ?? item.front ?? "")
    .trim()
    .slice(0, 500);
  const answer = String(item.answer ?? item.back ?? "")
    .trim()
    .slice(0, 2000);
  if (!question || !answer) return null;

  return {
    question,
    answer,
    phonetic: normalizeOptionalText(item.phonetic, 120) ?? undefined,
    partOfSpeech: normalizeOptionalText(item.partOfSpeech, 40) ?? undefined,
    exampleSentence:
      normalizeOptionalText(item.exampleSentence, 500) ?? undefined,
    exampleTranslation:
      normalizeOptionalText(item.exampleTranslation, 500) ?? undefined,
    hint: normalizeOptionalText(item.hint, 1000) ?? undefined,
    explanation: normalizeOptionalText(item.explanation, 4000) ?? undefined,
  };
};

const toStringList = (value: unknown, maxItems = 6, maxLen = 300): string[] => {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => normalizeOptionalText(String(item ?? ""), maxLen))
    .filter((item): item is string => Boolean(item))
    .slice(0, maxItems);
};

// ─── CARD GENERATION & PREVIEW ────────────────────────────────────────────────

export function buildTopicCardsPrompt(
  topic: string,
  count: number,
  context?: DeckAIContext,
): string {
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
}

export function buildSourceTextCardsPrompt(
  sourceText: string,
  count: number,
  context?: DeckAIContext,
): string {
  const trackInstructions =
    context?.deckType === "language"
      ? `Extract key vocabulary, idioms, or useful phrases from the text below. Front = ${context.targetLang || "target language"}, Back = ${context.sourceLang || "learner's language"}. Include phonetic, partOfSpeech, exampleSentence, and exampleTranslation when useful.`
      : `Extract the ${count} most important concepts, definitions, principles, or facts from the text below as atomic flashcards. Include a brief hint and explanation where helpful.`;

  const levelInfo = context?.level ? ` Learner level: ${context.level}.` : "";

  return (
    `You are an expert study assistant. ${trackInstructions}${levelInfo}\n\n` +
    `Output ONLY a valid JSON object (no markdown fences, no prose) with this exact shape:\n` +
    `{\n` +
    `  "summary": "A concise 2-3 sentence summary of the source material",\n` +
    `  "cards": [\n` +
    `    {\n` +
    `      "question": "Front of card",\n` +
    `      "answer": "Back of card",\n` +
    `      "phonetic": "optional",\n` +
    `      "partOfSpeech": "optional",\n` +
    `      "exampleSentence": "optional",\n` +
    `      "exampleTranslation": "optional",\n` +
    `      "hint": "optional",\n` +
    `      "explanation": "optional"\n` +
    `    }\n` +
    `  ]\n` +
    `}\n\n` +
    `Generate up to ${count} high-quality cards strictly grounded in this source material:\n` +
    `"""\n${sourceText}\n"""`
  );
}

export function parseCardsArray(
  raw: unknown,
  limit = 15,
): GeneratedFlashcard[] {
  const arr = Array.isArray(raw)
    ? raw
    : raw && typeof raw === "object" && Array.isArray((raw as any).cards)
      ? (raw as any).cards
      : null;

  if (!arr) {
    throw new Error("Expected an array of flashcards");
  }

  return arr
    .map(mapCardItem)
    .filter((c): c is GeneratedFlashcard => c !== null)
    .slice(0, limit);
}

export function parsePreviewResponse(
  raw: unknown,
  limit = 15,
): PreviewCardsResult {
  if (Array.isArray(raw)) {
    return {
      summary: "",
      cards: parseCardsArray(raw, limit),
    };
  }

  if (!raw || typeof raw !== "object") {
    throw new Error("Invalid preview response shape");
  }

  const obj = raw as Record<string, unknown>;
  const cards = parseCardsArray(obj.cards, limit);
  if (cards.length === 0) {
    throw new Error("AI did not return any valid flashcards");
  }

  return {
    summary: normalizeOptionalText(obj.summary, 1000) ?? "",
    cards,
  };
}

// ─── ON-CARD AI ASSISTANT ─────────────────────────────────────────────────────

const EXPLAIN_STYLE_INSTRUCTIONS: Record<AiExplainStyleInput, string> = {
  eli5: "Explain this concept or word like I am a curious 12-year-old using an intuitive everyday analogy. Keep it crystal clear and jargon-free.",
  examples:
    "Give 3–4 realistic, varied real-world examples showing how this word or concept is used in practice, with brief context notes.",
  compare:
    "Compare and contrast this item with 2–3 closely related or commonly confused words/concepts, highlighting exact nuances and when NOT to use it.",
  mnemonic:
    "Create a vivid, memorable mnemonic, etymology breakdown, or mental anchor so the learner never forgets this item.",
};

export function buildExplainCardPrompt(
  card: {
    front: string;
    back: string;
    hint?: string | null;
    explanation?: string | null;
  },
  style: AiExplainStyleInput,
  context?: DeckAIContext,
): string {
  const langContext =
    context?.deckType === "language"
      ? `Language track (target: ${context.targetLang || "unknown"}, native: ${context.sourceLang || "unknown"}${context.level ? `, level: ${context.level}` : ""}). Match explanations in a clear learner-friendly language (same language as the card back when possible).`
      : `Knowledge track${context?.level ? ` (level: ${context.level})` : ""}.`;

  return (
    `You are an adaptive study tutor. ${langContext}\n` +
    `Task: ${EXPLAIN_STYLE_INSTRUCTIONS[style]}\n\n` +
    `Card Front: ${card.front}\n` +
    `Card Back: ${card.back}\n` +
    (card.hint ? `Existing Hint: ${card.hint}\n` : "") +
    (card.explanation ? `Existing Explanation: ${card.explanation}\n` : "") +
    `\nOutput ONLY a valid JSON object (no markdown fences) with this shape:\n` +
    `{\n` +
    `  "title": "Short engaging heading (max 80 chars)",\n` +
    `  "explanation": "Main rich explanation in plain text or concise Markdown (max 1500 chars)",\n` +
    `  "keyPoints": ["2 to 4 crisp takeaways"],\n` +
    `  "examples": ["2 to 4 concrete examples or contrasts"]\n` +
    `}`
  );
}

export function parseExplainResponse(
  raw: unknown,
  style: AiExplainStyleInput,
): CardExplanationResult {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Invalid AI explanation response");
  }
  const obj = raw as Record<string, unknown>;
  const explanation = normalizeOptionalText(obj.explanation, 3000);
  if (!explanation) {
    throw new Error("AI explanation was empty");
  }

  return {
    style,
    title:
      normalizeOptionalText(obj.title, 120) ?? "AI Tutor Explanation",
    explanation,
    keyPoints: toStringList(obj.keyPoints, 5, 300),
    examples: toStringList(obj.examples, 5, 400),
  };
}

// ─── AI PRACTICE COACH ────────────────────────────────────────────────────────

export function buildCoachEvaluatePrompt(
  card: { front: string; back: string; explanation?: string | null },
  mode: AiCoachModeInput,
  userResponse: string,
  context?: DeckAIContext,
): string {
  const roleDesc =
    mode === "sentence"
      ? `You are a supportive language coach. The learner wrote an example sentence using the target term "${card.front}" (meaning: "${card.back}"). Target language: ${context?.targetLang || "the front language"}, learner language: ${context?.sourceLang || "English/Vietnamese"}${context?.level ? `, level ${context.level}` : ""}. Check grammar, word usage accuracy, naturalness, and tone.`
      : `You are an expert Feynman Technique coach. The learner tried to explain "${card.front}" in simple, intuitive own words (reference answer: "${card.back}"). Evaluate conceptual accuracy, clarity, missing essentials, and misconceptions.`;

  return (
    `${roleDesc}\n\n` +
    `Learner's response:\n"""\n${userResponse}\n"""\n\n` +
    `Output ONLY a valid JSON object (no markdown fences):\n` +
    `{\n` +
    `  "score": 85,\n` +
    `  "verdict": "excellent" | "good" | "needs_work",\n` +
    `  "strengths": ["1 to 3 things done well"],\n` +
    `  "improvements": ["1 to 3 specific corrections or gaps"],\n` +
    `  "correctedOrIdeal": "${mode === "sentence" ? "Natural corrected version of the learner's sentence" : "Crisp ideal Feynman explanation for reference"}",\n` +
    `  "tips": ["1 to 2 actionable study tips"]\n` +
    `}`
  );
}

export function parseCoachResponse(
  raw: unknown,
  mode: AiCoachModeInput,
): CoachEvaluationResult {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Invalid AI coach response");
  }
  const obj = raw as Record<string, unknown>;
  const rawScore = Number(obj.score);
  const score = Number.isFinite(rawScore)
    ? Math.max(0, Math.min(100, Math.round(rawScore)))
    : 70;

  const verdict: "excellent" | "good" | "needs_work" =
    obj.verdict === "excellent" ||
    obj.verdict === "good" ||
    obj.verdict === "needs_work"
      ? obj.verdict
      : score >= 85
        ? "excellent"
        : score >= 60
          ? "good"
          : "needs_work";

  const correctedOrIdeal =
    normalizeOptionalText(obj.correctedOrIdeal, 1500) ?? "";

  return {
    mode,
    score,
    verdict,
    strengths: toStringList(obj.strengths, 4, 300),
    improvements: toStringList(obj.improvements, 4, 300),
    correctedOrIdeal,
    tips: toStringList(obj.tips, 3, 300),
  };
}

// ─── MINI ROLEPLAY ────────────────────────────────────────────────────────────

export function buildRoleplayPrompt(
  deck: {
    name: string;
    topic?: string | null;
    deckType: DeckType;
    sourceLang?: string | null;
    targetLang?: string | null;
    level?: string | null;
  },
  deckCards: Array<{ front: string; back: string }>,
  scenario: string,
  messages: Array<{ role: "user" | "assistant"; content: string }>,
): string {
  const vocabSample = deckCards
    .slice(0, 15)
    .map((c) => `- ${c.front} => ${c.back}`)
    .join("\n");

  const modePrompt =
    deck.deckType === "language"
      ? `You are a friendly conversational roleplay partner speaking in ${deck.targetLang || "the deck's target language"} (learner native language: ${deck.sourceLang || "Vietnamese/English"}${deck.level ? `, level ${deck.level}` : ""}). Keep replies natural, 1–3 sentences, and gently weave in words from the deck. Provide a brief translation and gentle feedback on the learner's latest message (if any).`
      : `You are a Socratic tutor / interviewer conducting a practical scenario about "${deck.name}" (${deck.topic || "general knowledge"}). Ask realistic follow-up questions, probe understanding, and give brief coaching feedback.`;

  const history =
    messages.length === 0
      ? "(No messages yet — start the roleplay with an inviting opening line!)"
      : messages
          .map((m) => `${m.role === "user" ? "Learner" : "Partner"}: ${m.content}`)
          .join("\n");

  return (
    `${modePrompt}\n` +
    `Scenario: ${scenario || `Practicing ${deck.name}`}\n` +
    (vocabSample ? `Deck items to reinforce:\n${vocabSample}\n` : "") +
    `\nConversation so far:\n${history}\n\n` +
    `Output ONLY a valid JSON object (no markdown fences):\n` +
    `{\n` +
    `  "reply": "Your natural next conversational turn",\n` +
    `  "translation": "Optional translation of your reply into learner's language (empty string if not needed)",\n` +
    `  "feedback": "Optional 1-sentence encouraging tip on the learner's last message (empty string on first turn)",\n` +
    `  "suggestedCards": [\n` +
    `    {\n` +
    `      "front": "Useful word/phrase or concept from this turn (max 200 chars)",\n` +
    `      "back": "Meaning / explanation",\n` +
    `      "phonetic": "optional",\n` +
    `      "exampleSentence": "optional sentence"\n` +
    `    }\n` +
    `  ]\n` +
    `}`
  );
}

export function parseRoleplayResponse(raw: unknown): RoleplayTurnResult {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Invalid roleplay response");
  }
  const obj = raw as Record<string, unknown>;
  const reply = normalizeOptionalText(obj.reply, 2000);
  if (!reply) {
    throw new Error("Roleplay reply was empty");
  }

  const suggestedCards: RoleplaySuggestedCard[] = Array.isArray(
    obj.suggestedCards,
  )
    ? obj.suggestedCards
        .map((item: any): RoleplaySuggestedCard | null => {
          if (!item || typeof item !== "object") return null;
          const front = normalizeOptionalText(item.front, 300);
          const back = normalizeOptionalText(item.back, 1000);
          if (!front || !back) return null;
          return {
            front,
            back,
            phonetic: normalizeOptionalText(item.phonetic, 120) ?? undefined,
            exampleSentence:
              normalizeOptionalText(item.exampleSentence, 500) ?? undefined,
          };
        })
        .filter((item): item is RoleplaySuggestedCard => item !== null)
        .slice(0, 4)
    : [];

  return {
    reply,
    translation: normalizeOptionalText(obj.translation, 1500) ?? undefined,
    feedback: normalizeOptionalText(obj.feedback, 1000) ?? undefined,
    suggestedCards,
  };
}

// ─── AI LEARNING PATH GENERATOR ───────────────────────────────────────────────

export function buildLearningPathPrompt(input: {
  goal: string;
  track: DeckType;
  sourceLang?: string | null;
  targetLang?: string | null;
  level?: string | null;
  moduleCount: number;
}): string {
  const { goal, track, sourceLang, targetLang, level, moduleCount } = input;
  const trackDesc =
    track === "language"
      ? `Language learning path (${targetLang || "target language"} explained in ${sourceLang || "Vietnamese or English"}${level ? `, starting level ${level}` : ""}). Each module needs 4 practical starter vocabulary/phrase cards with phonetic and exampleSentence when helpful.`
      : `Structured knowledge curriculum${level ? ` for ${level} level` : ""}. Each module needs 4 atomic concept flashcards with hint/explanation.`;

  return (
    `You are an instructional curriculum designer. Create a progressive ${moduleCount}-module learning roadmap for this goal: "${goal}".\n` +
    `${trackDesc}\n\n` +
    `Output ONLY a valid JSON object (no markdown fences) with this shape:\n` +
    `{\n` +
    `  "title": "Inspiring concise path title",\n` +
    `  "overview": "2 sentence overview of how the learner progresses from Module 1 to Module ${moduleCount}",\n` +
    `  "modules": [\n` +
    `    {\n` +
    `      "title": "Module title",\n` +
    `      "topic": "Short deck topic label",\n` +
    `      "description": "What this module covers",\n` +
    `      "objectives": ["2-3 clear learning outcomes"],\n` +
    `      "cards": [\n` +
    `        {\n` +
    `          "question": "Front of starter card",\n` +
    `          "answer": "Back of starter card",\n` +
    `          "phonetic": "optional",\n` +
    `          "partOfSpeech": "optional",\n` +
    `          "exampleSentence": "optional",\n` +
    `          "exampleTranslation": "optional",\n` +
    `          "hint": "optional",\n` +
    `          "explanation": "optional"\n` +
    `        }\n` +
    `      ]\n` +
    `    }\n` +
    `  ]\n` +
    `}`
  );
}

export function parseLearningPathResponse(
  raw: unknown,
  fallbackGoal: string,
  expectedModules = 4,
): GeneratedLearningPath {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Invalid learning path response");
  }

  const obj = raw as Record<string, unknown>;
  const rawModules = Array.isArray(obj.modules) ? obj.modules : [];

  const modules: GeneratedLearningPathModule[] = rawModules
    .slice(0, Math.max(expectedModules, 6))
    .map((m: any, idx: number): GeneratedLearningPathModule | null => {
      if (!m || typeof m !== "object") return null;
      const title =
        normalizeOptionalText(m.title, 200) ?? `Module ${idx + 1}`;
      const topic = normalizeOptionalText(m.topic, 255) ?? title;
      const description = normalizeOptionalText(m.description, 1000) ?? "";
      const objectives = toStringList(m.objectives, 6, 250);
      const cards = Array.isArray(m.cards) ? parseCardsArray(m.cards, 10) : [];

      return {
        title,
        topic,
        description,
        objectives,
        cards,
      };
    })
    .filter((m): m is GeneratedLearningPathModule => m !== null);

  if (modules.length === 0) {
    throw new Error("Learning path must contain at least one module");
  }

  return {
    title:
      normalizeOptionalText(obj.title, 255) ??
      `Learning Path: ${fallbackGoal.slice(0, 80)}`,
    overview: normalizeOptionalText(obj.overview, 2000) ?? "",
    modules,
  };
}
