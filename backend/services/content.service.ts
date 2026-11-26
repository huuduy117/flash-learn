export type DeckType = "language" | "knowledge";
export type CardType = "basic" | "vocabulary" | "cloze" | "concept";

export interface CardExample {
  sentence: string;
  translation?: string;
}

export interface CardMetadata {
  phonetic?: string;
  partOfSpeech?: string;
  examples?: CardExample[];
  synonyms?: string[];
  codeLanguage?: string;
  sourceRef?: string;
}

const VALID_DECK_TYPES = new Set<DeckType>(["language", "knowledge"]);
const VALID_CARD_TYPES = new Set<CardType>([
  "basic",
  "vocabulary",
  "cloze",
  "concept",
]);

export function normalizeDeckType(value: unknown): DeckType {
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase() as DeckType;
    if (VALID_DECK_TYPES.has(normalized)) {
      return normalized;
    }
  }
  return "knowledge";
}

export function normalizeCardType(
  value: unknown,
  fallback: CardType = "basic",
): CardType {
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase() as CardType;
    if (VALID_CARD_TYPES.has(normalized)) {
      return normalized;
    }
  }
  return fallback;
}

export function normalizeLangCode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().toLowerCase();
  if (trimmed.length < 2 || trimmed.length > 16) return null;
  return trimmed;
}

export function normalizeLevel(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, 32);
}

export function normalizeTags(value: unknown): string[] {
  let rawList: string[] = [];
  if (Array.isArray(value)) {
    rawList = value.map((item) => String(item ?? ""));
  } else if (typeof value === "string") {
    rawList = value.split(",");
  } else {
    return [];
  }

  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of rawList) {
    const cleaned = item.trim().toLowerCase().slice(0, 30);
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    result.push(cleaned);
    if (result.length >= 10) break;
  }
  return result;
}

export function normalizeOptionalText(
  value: unknown,
  maxLen: number = 2000,
): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLen);
}

export function normalizeCardMetadata(value: unknown): CardMetadata {
  let raw = value;
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw);
    } catch {
      return {};
    }
  }

  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }

  const obj = raw as Record<string, unknown>;
  const metadata: CardMetadata = {};

  const phonetic = normalizeOptionalText(obj.phonetic, 120);
  if (phonetic) metadata.phonetic = phonetic;

  const partOfSpeech = normalizeOptionalText(obj.partOfSpeech, 40);
  if (partOfSpeech) metadata.partOfSpeech = partOfSpeech;

  const codeLanguage = normalizeOptionalText(obj.codeLanguage, 40);
  if (codeLanguage) metadata.codeLanguage = codeLanguage;

  const sourceRef = normalizeOptionalText(obj.sourceRef, 300);
  if (sourceRef) metadata.sourceRef = sourceRef;

  if (Array.isArray(obj.examples)) {
    const examples: CardExample[] = [];
    for (const item of obj.examples) {
      if (!item || typeof item !== "object") continue;
      const ex = item as Record<string, unknown>;
      const sentence = normalizeOptionalText(ex.sentence, 500);
      if (!sentence) continue;
      const translation = normalizeOptionalText(ex.translation, 500);
      examples.push(translation ? { sentence, translation } : { sentence });
      if (examples.length >= 5) break;
    }
    if (examples.length > 0) metadata.examples = examples;
  }

  if (Array.isArray(obj.synonyms)) {
    const seen = new Set<string>();
    const synonyms: string[] = [];
    for (const item of obj.synonyms) {
      const syn = normalizeOptionalText(item, 60);
      if (!syn) continue;
      const key = syn.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      synonyms.push(syn);
      if (synonyms.length >= 8) break;
    }
    if (synonyms.length > 0) metadata.synonyms = synonyms;
  }

  return metadata;
}
