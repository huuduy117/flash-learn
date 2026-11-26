export type ClozeSegment =
  | { type: "text"; content: string }
  | { type: "cloze"; index: number; answer: string; hint?: string };

// Matches {{c1::answer}}, {{c1::answer::hint}}, or shorthand {{answer}}
const CLOZE_REGEX = /\{\{(?:c(\d+)::)?([\s\S]+?)(?:::([\s\S]+?))?\}\}/g;

export function hasClozeSyntax(text: string): boolean {
  if (!text) return false;
  CLOZE_REGEX.lastIndex = 0;
  return CLOZE_REGEX.test(text);
}

export function parseClozeSegments(text: string): ClozeSegment[] {
  if (!text) return [];
  const segments: ClozeSegment[] = [];
  let lastIndex = 0;
  let autoIndex = 1;

  CLOZE_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = CLOZE_REGEX.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        type: "text",
        content: text.slice(lastIndex, match.index),
      });
    }

    const parsedIndex = match[1] ? parseInt(match[1], 10) : autoIndex;
    autoIndex += 1;
    const answer = (match[2] ?? "").trim();
    const hint = match[3]?.trim() || undefined;

    if (answer) {
      segments.push({
        type: "cloze",
        index: Number.isFinite(parsedIndex) ? parsedIndex : 1,
        answer,
        hint,
      });
    } else {
      segments.push({
        type: "text",
        content: match[0],
      });
    }

    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    segments.push({
      type: "text",
      content: text.slice(lastIndex),
    });
  }

  return segments;
}

/**
 * Strip cloze markers, Markdown syntax, and math delimiters so TTS reads natural speech.
 */
export function stripMarkupForSpeech(text: string): string {
  if (!text) return "";
  return text
    .replace(CLOZE_REGEX, (_full, _idx, answer) => String(answer ?? "").trim())
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\$\$([\s\S]+?)\$\$/g, "$1")
    .replace(/\$([^$]+)\$/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();
}
