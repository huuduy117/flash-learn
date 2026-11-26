import {
  hasClozeSyntax,
  parseClozeSegments,
  stripMarkupForSpeech,
} from "./cloze";
import type { StudyCardItem, StudyScope } from "./types";

export interface TypedAnswerEvaluation {
  status: "exact" | "close" | "wrong";
  distance: number;
  expectedClean: string;
}

export interface QuizOption {
  id: string;
  text: string;
  isCorrect: boolean;
}

export interface ClozeBlank {
  index: number;
  answer: string;
  hint?: string;
}

export interface ClozeExercise {
  promptText: string;
  blanks: ClozeBlank[];
  isSynthetic: boolean;
}

export function normalizeAnswerText(text: string): string {
  return (text || "")
    .normalize("NFC")
    .toLowerCase()
    .trim()
    .replace(/^[.,!?;:'"()[\]]+|[.,!?;:'"()[\]]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  let curr = new Array<number>(n + 1);

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost,
      );
    }
    [prev, curr] = [curr, prev];
  }

  return prev[n];
}

export function evaluateTypedAnswer(
  userInput: string,
  expected: string,
): TypedAnswerEvaluation {
  const expectedClean = stripMarkupForSpeech(expected);
  const normalizedInput = normalizeAnswerText(userInput);
  const normalizedFullExpected = normalizeAnswerText(expectedClean);

  if (!normalizedInput) {
    return {
      status: "wrong",
      distance: normalizedFullExpected.length,
      expectedClean,
    };
  }

  const splitAlts = expectedClean
    .split(/[\/;|]/)
    .map((s) => normalizeAnswerText(s))
    .filter(Boolean);

  const candidates = Array.from(
    new Set([normalizedFullExpected, ...splitAlts].filter(Boolean)),
  );

  let bestDistance = Number.POSITIVE_INFINITY;
  let bestTargetLen = normalizedFullExpected.length;

  for (const candidate of candidates) {
    const dist = levenshteinDistance(normalizedInput, candidate);
    if (dist < bestDistance) {
      bestDistance = dist;
      bestTargetLen = candidate.length;
    }
  }

  if (bestDistance === 0) {
    return { status: "exact", distance: 0, expectedClean };
  }

  const typoThreshold = bestTargetLen >= 8 ? 2 : 1;
  if (bestTargetLen >= 4 && bestDistance <= typoThreshold) {
    return { status: "close", distance: bestDistance, expectedClean };
  }

  return {
    status: "wrong",
    distance: Number.isFinite(bestDistance) ? bestDistance : normalizedInput.length,
    expectedClean,
  };
}

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function buildQuizOptions(
  targetCard: StudyCardItem,
  poolCards: StudyCardItem[],
  reversed: boolean,
  maxOptions: number = 4,
  rng: () => number = Math.random,
): QuizOption[] {
  const rawCorrect = reversed ? targetCard.front : targetCard.back;
  const correctText = stripMarkupForSpeech(rawCorrect) || rawCorrect.trim();
  const normalizedCorrect = normalizeAnswerText(correctText);

  const seenNormalized = new Set<string>();
  if (normalizedCorrect) seenNormalized.add(normalizedCorrect);

  // Prefer distractors from the same deck / cardType first
  const candidates = poolCards
    .filter((c) => String(c.id) !== String(targetCard.id))
    .sort((a, b) => {
      const aScore =
        (a.deckId === targetCard.deckId ? 2 : 0) +
        (a.cardType === targetCard.cardType ? 1 : 0);
      const bScore =
        (b.deckId === targetCard.deckId ? 2 : 0) +
        (b.cardType === targetCard.cardType ? 1 : 0);
      return bScore - aScore;
    });

  const shuffledCandidates = shuffleWithRng(candidates, rng);
  const distractors: QuizOption[] = [];

  for (const card of shuffledCandidates) {
    const rawText = reversed ? card.front : card.back;
    const cleanText = stripMarkupForSpeech(rawText) || rawText.trim();
    const norm = normalizeAnswerText(cleanText);
    if (!cleanText || !norm || seenNormalized.has(norm)) continue;

    seenNormalized.add(norm);
    distractors.push({
      id: `opt-${card.id}`,
      text: cleanText,
      isCorrect: false,
    });
    if (distractors.length >= maxOptions - 1) break;
  }

  const options: QuizOption[] = [
    {
      id: `opt-${targetCard.id}-correct`,
      text: correctText,
      isCorrect: true,
    },
    ...distractors,
  ];

  return shuffleWithRng(options, rng);
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function extractClozeExercise(
  card: StudyCardItem,
): ClozeExercise | null {
  if (hasClozeSyntax(card.front)) {
    const segments = parseClozeSegments(card.front);
    const blanks: ClozeBlank[] = [];
    for (const seg of segments) {
      if (seg.type === "cloze") {
        blanks.push({
          index: seg.index,
          answer: seg.answer,
          hint: seg.hint,
        });
      }
    }
    if (blanks.length > 0) {
      return {
        promptText: card.front,
        blanks,
        isSynthetic: false,
      };
    }
  }

  const exampleSentence = card.metadata?.examples?.[0]?.sentence?.trim();
  const targetWord = stripMarkupForSpeech(card.front).trim();
  if (exampleSentence && targetWord && targetWord.length >= 2) {
    const regex = new RegExp(`\\b(${escapeRegExp(targetWord)})\\b`, "i");
    const match = exampleSentence.match(regex);
    if (match && match[1]) {
      const matched = match[1];
      const promptText = exampleSentence.replace(regex, `{{c1::${matched}}}`);
      return {
        promptText,
        blanks: [{ index: 1, answer: matched }],
        isSynthetic: true,
      };
    }
  }

  return null;
}

export function filterCardsByScope(
  dueCards: StudyCardItem[],
  allCards: StudyCardItem[],
  scope: StudyScope,
): StudyCardItem[] {
  if (scope === "due") return dueCards;
  if (scope === "cram-all") return allCards;
  return allCards.filter(
    (c) =>
      c.difficulty === "hard" ||
      (c.lapses ?? 0) > 0 ||
      c.state === "relearning",
  );
}
