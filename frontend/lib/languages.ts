export interface LanguageOption {
  code: string;
  label: string;
  locale: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: "en", label: "English", locale: "en-US" },
  { code: "vi", label: "Vietnamese", locale: "vi-VN" },
  { code: "ja", label: "Japanese", locale: "ja-JP" },
  { code: "ko", label: "Korean", locale: "ko-KR" },
  { code: "zh", label: "Chinese", locale: "zh-CN" },
  { code: "fr", label: "French", locale: "fr-FR" },
  { code: "de", label: "German", locale: "de-DE" },
  { code: "es", label: "Spanish", locale: "es-ES" },
];

export const LANGUAGE_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export const KNOWLEDGE_LEVELS = [
  "Beginner",
  "Intermediate",
  "Advanced",
] as const;

export const PART_OF_SPEECH_OPTIONS = [
  "noun",
  "verb",
  "adjective",
  "adverb",
  "phrase",
  "idiom",
  "other",
] as const;

export function getLanguageLabel(code?: string | null): string {
  if (!code) return "";
  const normalized = code.trim().toLowerCase();
  const match = LANGUAGE_OPTIONS.find((l) => l.code === normalized);
  return match ? match.label : code.toUpperCase();
}

export function getLocaleForLang(code?: string | null): string {
  if (!code) return "en-US";
  const normalized = code.trim().toLowerCase();
  const match = LANGUAGE_OPTIONS.find((l) => l.code === normalized);
  if (match) return match.locale;
  if (normalized.includes("-")) return code;
  return `${normalized}-${normalized.toUpperCase()}`;
}
