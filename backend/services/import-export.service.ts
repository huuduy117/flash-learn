import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { inflateRawSync } from "node:zlib";
import type { CardMetadata, CardType, DeckType } from "./content.service";

export class ImportParseError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "ImportParseError";
    this.status = status;
  }
}

export type DelimiterChar = "," | "\t" | ";";

export interface ImportedCardDraft {
  front: string;
  back: string;
  cardType?: CardType;
  difficulty?: "easy" | "medium" | "hard";
  hint?: string | null;
  explanation?: string | null;
  metadata?: CardMetadata;
}

export interface ColumnMappingSuggestion {
  hasHeader: boolean;
  frontIndex: number;
  backIndex: number;
  hintIndex: number | null;
  explanationIndex: number | null;
  phoneticIndex: number | null;
}

export interface ImportPreviewResult {
  sourceFormat: "csv" | "tsv" | "quizlet" | "json" | "apkg";
  delimiter?: DelimiterChar;
  columns?: string[];
  rawRows?: string[][];
  mapping?: ColumnMappingSuggestion;
  deckMeta?: {
    name?: string;
    topic?: string;
    description?: string;
    deckType?: DeckType;
    sourceLang?: string | null;
    targetLang?: string | null;
    level?: string | null;
    tags?: string[];
  };
  cards: ImportedCardDraft[];
  totalDetected: number;
  truncated: boolean;
}

const MAX_IMPORT_PREVIEW_ROWS = 500;
const MAX_ANKI_ENTRY_BYTES = 25 * 1024 * 1024; // 25 MB zip-bomb safety cap

const stripBom = (text: string): string =>
  text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;

/**
 * Counts occurrences of candidate delimiters outside quoted strings in the
 * first non-empty lines to auto-detect CSV vs TSV vs semicolon-delimited files.
 */
export function detectDelimiter(text: string): DelimiterChar {
  const clean = stripBom(text).trim();
  const sampleLines = clean
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 5);

  if (sampleLines.length === 0) return ",";

  const candidates: DelimiterChar[] = ["\t", ",", ";"];
  let best: DelimiterChar = ",";
  let bestScore = -1;

  for (const delim of candidates) {
    const counts = sampleLines.map((line) => {
      let inQuotes = false;
      let count = 0;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQuotes && line[i + 1] === '"') {
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (!inQuotes && ch === delim) {
          count++;
        }
      }
      return count;
    });

    const first = counts[0];
    if (first === 0) continue;
    const consistent = counts.every((c) => c === first) ? 10 : 0;
    const score = first + consistent;
    if (score > bestScore) {
      bestScore = score;
      best = delim;
    }
  }

  return best;
}

/**
 * Full RFC-4180 compliant delimited text parser supporting UTF-8 BOM, quoted
 * fields, escaped double-quotes (`""`), and multiline quoted cells.
 */
export function parseDelimitedText(
  rawText: string,
  explicitDelimiter?: DelimiterChar,
): { delimiter: DelimiterChar; rows: string[][] } {
  const text = stripBom(rawText);
  if (!text.trim()) {
    throw new ImportParseError("The provided text or file is empty.");
  }

  const delimiter = explicitDelimiter ?? detectDelimiter(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      if (cell.length === 0) {
        inQuotes = true;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === delimiter) {
      row.push(cell.trim());
      cell = "";
      continue;
    }

    if (ch === "\r") {
      if (text[i + 1] === "\n") i++;
      row.push(cell.trim());
      if (row.some((v) => v.length > 0)) rows.push(row);
      row = [];
      cell = "";
      continue;
    }

    if (ch === "\n") {
      row.push(cell.trim());
      if (row.some((v) => v.length > 0)) rows.push(row);
      row = [];
      cell = "";
      continue;
    }

    cell += ch;
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    if (row.some((v) => v.length > 0)) rows.push(row);
  }

  if (rows.length === 0) {
    throw new ImportParseError("No valid rows found in delimited input.");
  }

  return { delimiter, rows };
}

const HEADER_HINTS = {
  front: new Set([
    "front",
    "question",
    "term",
    "word",
    "prompt",
    "cue",
    "expression",
    "vocabulary",
  ]),
  back: new Set([
    "back",
    "answer",
    "definition",
    "meaning",
    "translation",
    "response",
  ]),
  hint: new Set(["hint", "clue", "mnemonic"]),
  explanation: new Set(["explanation", "notes", "note", "detail", "context"]),
  phonetic: new Set(["phonetic", "ipa", "pronunciation", "reading", "pinyin"]),
};

export function suggestColumnMapping(rows: string[][]): {
  headers: string[];
  dataRows: string[][];
  mapping: ColumnMappingSuggestion;
} {
  if (rows.length === 0) {
    return {
      headers: [],
      dataRows: [],
      mapping: {
        hasHeader: false,
        frontIndex: 0,
        backIndex: 1,
        hintIndex: null,
        explanationIndex: null,
        phoneticIndex: null,
      },
    };
  }

  const firstRow = rows[0];
  const lowerCells = firstRow.map((c) => c.trim().toLowerCase());

  let frontMatch = -1;
  let backMatch = -1;
  let hintMatch: number | null = null;
  let explanationMatch: number | null = null;
  let phoneticMatch: number | null = null;

  lowerCells.forEach((cell, idx) => {
    if (frontMatch === -1 && HEADER_HINTS.front.has(cell)) frontMatch = idx;
    else if (backMatch === -1 && HEADER_HINTS.back.has(cell)) backMatch = idx;
    else if (hintMatch === null && HEADER_HINTS.hint.has(cell)) hintMatch = idx;
    else if (explanationMatch === null && HEADER_HINTS.explanation.has(cell))
      explanationMatch = idx;
    else if (phoneticMatch === null && HEADER_HINTS.phonetic.has(cell))
      phoneticMatch = idx;
  });

  const hasHeader = frontMatch !== -1 || backMatch !== -1;
  const maxCols = rows.reduce((max, r) => Math.max(max, r.length), 0);
  const headers = hasHeader
    ? Array.from({ length: maxCols }, (_, i) => firstRow[i] || `Column ${i + 1}`)
    : Array.from({ length: maxCols }, (_, i) => `Column ${i + 1}`);

  const dataRows = hasHeader ? rows.slice(1) : rows;
  const frontIndex = frontMatch !== -1 ? frontMatch : 0;
  const backIndex =
    backMatch !== -1 ? backMatch : maxCols > 1 ? (frontIndex === 0 ? 1 : 0) : 0;

  return {
    headers,
    dataRows,
    mapping: {
      hasHeader,
      frontIndex,
      backIndex,
      hintIndex: hintMatch,
      explanationIndex: explanationMatch,
      phoneticIndex: phoneticMatch,
    },
  };
}

export function mapRowsToCards(
  dataRows: string[][],
  mapping: Pick<
    ColumnMappingSuggestion,
    "frontIndex" | "backIndex" | "hintIndex" | "explanationIndex" | "phoneticIndex"
  >,
): ImportedCardDraft[] {
  const cards: ImportedCardDraft[] = [];

  for (const row of dataRows) {
    const front = (row[mapping.frontIndex] ?? "").trim().slice(0, 500);
    const back = (row[mapping.backIndex] ?? "").trim().slice(0, 2000);
    if (!front || !back) continue;

    const hint =
      mapping.hintIndex !== null
        ? (row[mapping.hintIndex] ?? "").trim().slice(0, 1000) || null
        : null;
    const explanation =
      mapping.explanationIndex !== null
        ? (row[mapping.explanationIndex] ?? "").trim().slice(0, 4000) || null
        : null;
    const phonetic =
      mapping.phoneticIndex !== null
        ? (row[mapping.phoneticIndex] ?? "").trim().slice(0, 120)
        : "";

    cards.push({
      front,
      back,
      cardType: "basic",
      difficulty: "medium",
      hint,
      explanation,
      ...(phonetic ? { metadata: { phonetic } } : {}),
    });
  }

  return cards;
}

export function parseQuizletText(
  rawText: string,
  termSeparator = "auto",
  cardSeparator = "\n",
): ImportedCardDraft[] {
  const normalized = stripBom(rawText).replace(/\r\n/g, "\n").trim();
  if (!normalized) {
    throw new ImportParseError("Paste your Quizlet terms first.");
  }

  const normalizedCardSep = cardSeparator === "\\n\\n" ? "\n\n" : cardSeparator === "\\n" ? "\n" : cardSeparator;
  const entries = normalized
    .split(normalizedCardSep || "\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const cards: ImportedCardDraft[] = [];
  const autoSeps = ["\t", " - ", " — ", ";", ","];

  for (const entry of entries) {
    let sep = termSeparator === "\\t" ? "\t" : termSeparator;
    if (sep === "auto") {
      sep = autoSeps.find((candidate) => entry.includes(candidate)) ?? "\t";
    }

    const idx = entry.indexOf(sep);
    if (idx <= 0) continue;

    const front = entry.slice(0, idx).trim().slice(0, 500);
    const back = entry.slice(idx + sep.length).trim().slice(0, 2000);
    if (!front || !back) continue;

    cards.push({
      front,
      back,
      cardType: "basic",
      difficulty: "medium",
    });
  }

  if (cards.length === 0) {
    throw new ImportParseError(
      "Could not extract any term/definition pairs. Check your separator setting.",
    );
  }

  return cards;
}

const normalizeImportedCard = (raw: any): ImportedCardDraft | null => {
  if (!raw || typeof raw !== "object") return null;
  const front = String(raw.front ?? raw.question ?? raw.term ?? "")
    .trim()
    .slice(0, 500);
  const back = String(raw.back ?? raw.answer ?? raw.definition ?? "")
    .trim()
    .slice(0, 2000);

  if (!front || !back) return null;

  const validTypes = new Set(["basic", "vocabulary", "cloze", "concept"]);
  const validDiff = new Set(["easy", "medium", "hard"]);

  return {
    front,
    back,
    cardType: validTypes.has(raw.cardType) ? raw.cardType : "basic",
    difficulty: validDiff.has(raw.difficulty) ? raw.difficulty : "medium",
    hint: typeof raw.hint === "string" && raw.hint.trim() ? raw.hint.trim().slice(0, 1000) : null,
    explanation:
      typeof raw.explanation === "string" && raw.explanation.trim()
        ? raw.explanation.trim().slice(0, 4000)
        : null,
    metadata:
      raw.metadata && typeof raw.metadata === "object" && !Array.isArray(raw.metadata)
        ? raw.metadata
        : undefined,
  };
};

export function parseJsonImport(rawText: string): {
  deckMeta?: ImportPreviewResult["deckMeta"];
  cards: ImportedCardDraft[];
} {
  let parsed: any;
  try {
    parsed = JSON.parse(stripBom(rawText));
  } catch {
    throw new ImportParseError("Invalid JSON file.");
  }

  if (Array.isArray(parsed)) {
    const cards = parsed
      .map(normalizeImportedCard)
      .filter((c): c is ImportedCardDraft => c !== null);
    if (cards.length === 0) {
      throw new ImportParseError("JSON array contains no valid cards (need front & back).");
    }
    return { cards };
  }

  if (parsed && typeof parsed === "object") {
    // FlashLearn full account export: { exportedAt, user, decks: [{ ..., cards: [...] }] }
    if (Array.isArray(parsed.decks)) {
      const cards: ImportedCardDraft[] = [];
      let deckMeta: ImportPreviewResult["deckMeta"];
      for (const deck of parsed.decks) {
        if (!deckMeta && deck && typeof deck === "object") {
          deckMeta = {
            name: typeof deck.name === "string" ? deck.name : undefined,
            topic: typeof deck.topic === "string" ? deck.topic : undefined,
            description:
              typeof deck.description === "string" ? deck.description : undefined,
            deckType:
              deck.deckType === "language" || deck.deckType === "knowledge"
                ? deck.deckType
                : undefined,
            sourceLang: typeof deck.sourceLang === "string" ? deck.sourceLang : null,
            targetLang: typeof deck.targetLang === "string" ? deck.targetLang : null,
            level: typeof deck.level === "string" ? deck.level : null,
            tags: Array.isArray(deck.tags) ? deck.tags : undefined,
          };
        }
        if (Array.isArray(deck?.cards)) {
          for (const rawCard of deck.cards) {
            const mapped = normalizeImportedCard(rawCard);
            if (mapped) cards.push(mapped);
          }
        }
      }
      if (cards.length === 0) {
        throw new ImportParseError("Export JSON contains no cards.");
      }
      return { deckMeta, cards };
    }

    // Single deck export: { deck?: {...}, cards: [...] }
    if (Array.isArray(parsed.cards)) {
      const cards = parsed.cards
        .map(normalizeImportedCard)
        .filter((c): c is ImportedCardDraft => c !== null);
      if (cards.length === 0) {
        throw new ImportParseError("JSON contains no valid cards.");
      }
      const d = parsed.deck && typeof parsed.deck === "object" ? parsed.deck : parsed;
      return {
        deckMeta: {
          name: typeof d.name === "string" ? d.name : undefined,
          topic: typeof d.topic === "string" ? d.topic : undefined,
          description: typeof d.description === "string" ? d.description : undefined,
          deckType:
            d.deckType === "language" || d.deckType === "knowledge"
              ? d.deckType
              : undefined,
          sourceLang: typeof d.sourceLang === "string" ? d.sourceLang : null,
          targetLang: typeof d.targetLang === "string" ? d.targetLang : null,
          level: typeof d.level === "string" ? d.level : null,
          tags: Array.isArray(d.tags) ? d.tags : undefined,
        },
        cards,
      };
    }
  }

  throw new ImportParseError(
    "Unsupported JSON structure. Expected an array of cards or a FlashLearn deck export.",
  );
}

const stripHtml = (input: string): string =>
  input
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\/\s*(p|div|li|tr)\s*>/gi, "\n")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();

/**
 * Pure-Node ZIP reader supporting Stored (0) and Deflate (8) entries with a
 * strict decompressed size cap against zip bombs.
 */
function extractZipEntry(
  zipBuffer: Buffer,
  candidateNames: string[],
): Buffer | null {
  // Locate End of Central Directory record (0x06054b50) scanning backwards.
  const minOffset = Math.max(0, zipBuffer.length - 65557);
  let eocdOffset = -1;
  for (let i = zipBuffer.length - 22; i >= minOffset; i--) {
    if (zipBuffer.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new ImportParseError("Invalid .apkg file (not a valid ZIP archive).");
  }

  const entryCount = zipBuffer.readUInt16LE(eocdOffset + 10);
  const cdOffset = zipBuffer.readUInt32LE(eocdOffset + 16);

  if (cdOffset >= zipBuffer.length) {
    throw new ImportParseError("Corrupt .apkg ZIP directory.");
  }

  let cursor = cdOffset;
  const entries = new Map<
    string,
    { method: number; compressedSize: number; uncompressedSize: number; localOffset: number }
  >();

  for (let idx = 0; idx < entryCount && cursor + 46 <= zipBuffer.length; idx++) {
    if (zipBuffer.readUInt32LE(cursor) !== 0x02014b50) break;

    const method = zipBuffer.readUInt16LE(cursor + 10);
    const compressedSize = zipBuffer.readUInt32LE(cursor + 20);
    const uncompressedSize = zipBuffer.readUInt32LE(cursor + 24);
    const fileNameLen = zipBuffer.readUInt16LE(cursor + 28);
    const extraLen = zipBuffer.readUInt16LE(cursor + 30);
    const commentLen = zipBuffer.readUInt16LE(cursor + 32);
    const localOffset = zipBuffer.readUInt32LE(cursor + 42);

    const fileName = zipBuffer
      .subarray(cursor + 46, cursor + 46 + fileNameLen)
      .toString("utf8");

    entries.set(fileName, {
      method,
      compressedSize,
      uncompressedSize,
      localOffset,
    });

    cursor += 46 + fileNameLen + extraLen + commentLen;
  }

  const targetName = candidateNames.find((name) => entries.has(name));
  if (!targetName) return null;

  const entry = entries.get(targetName)!;
  if (entry.uncompressedSize > MAX_ANKI_ENTRY_BYTES) {
    throw new ImportParseError("Anki collection database exceeds 25 MB limit.");
  }
  if (entry.localOffset + 30 > zipBuffer.length) {
    throw new ImportParseError("Corrupt .apkg local header.");
  }
  if (zipBuffer.readUInt32LE(entry.localOffset) !== 0x04034b50) {
    throw new ImportParseError("Invalid .apkg local file signature.");
  }

  const localNameLen = zipBuffer.readUInt16LE(entry.localOffset + 26);
  const localExtraLen = zipBuffer.readUInt16LE(entry.localOffset + 28);
  const dataStart = entry.localOffset + 30 + localNameLen + localExtraLen;
  const dataEnd = dataStart + entry.compressedSize;
  if (dataEnd > zipBuffer.length) {
    throw new ImportParseError("Truncated .apkg entry payload.");
  }

  const compressed = zipBuffer.subarray(dataStart, dataEnd);
  if (entry.method === 0) {
    return Buffer.from(compressed);
  }
  if (entry.method === 8) {
    const inflated = inflateRawSync(compressed, {
      maxOutputLength: MAX_ANKI_ENTRY_BYTES,
    });
    return inflated;
  }

  throw new ImportParseError(
    `Unsupported ZIP compression method (${entry.method}) inside .apkg.`,
  );
}

/**
 * Extracts notes from an Anki `.apkg` archive (`collection.anki21` or
 * `collection.anki2` SQLite database) using Node 24's built-in `node:sqlite`.
 */
export async function parseAnkiApkg(buffer: Buffer): Promise<{
  deckName?: string;
  cards: ImportedCardDraft[];
}> {
  // Note: Anki 23+ also ships `.anki21b` (zstd-compressed protobuf); we support
  // standard SQLite collections (`collection.anki21` and `collection.anki2`).
  const dbBytes = extractZipEntry(buffer, [
    "collection.anki21",
    "collection.anki2",
  ]);
  if (!dbBytes) {
    throw new ImportParseError(
      "Could not find a readable SQLite collection (collection.anki21 / collection.anki2) inside this .apkg file.",
    );
  }

  const tempDbPath = path.join(
    os.tmpdir(),
    `flashlearn_apkg_${crypto.randomUUID()}.sqlite`,
  );

  try {
    fs.writeFileSync(tempDbPath, dbBytes);
    const sqlite = (await import("node:sqlite" as string)) as {
      DatabaseSync: new (
        filename: string,
        options?: { readOnly?: boolean },
      ) => {
        prepare: (sql: string) => {
          all: (...params: unknown[]) => Array<Record<string, unknown>>;
          get: (...params: unknown[]) => Record<string, unknown> | undefined;
        };
        close: () => void;
      };
    };

    const db = new sqlite.DatabaseSync(tempDbPath, { readOnly: true });
    try {
      let deckName: string | undefined;
      try {
        const colRow = db.prepare("SELECT decks FROM col LIMIT 1").get();
        if (colRow && typeof colRow.decks === "string") {
          const decksJson = JSON.parse(colRow.decks) as Record<
            string,
            { name?: string }
          >;
          const named = Object.values(decksJson).find(
            (d) => d?.name && d.name !== "Default",
          );
          if (named?.name) deckName = named.name.trim().slice(0, 200);
        }
      } catch {
        // Older/custom collections may differ; deck name is optional.
      }

      const noteRows = db
        .prepare("SELECT flds FROM notes LIMIT 2000")
        .all() as Array<{ flds?: unknown }>;

      const cards: ImportedCardDraft[] = [];
      for (const row of noteRows) {
        if (typeof row.flds !== "string") continue;
        const fields = row.flds.split("\x1f").map(stripHtml);
        const front = (fields[0] ?? "").trim().slice(0, 500);
        const back = (fields[1] ?? "").trim().slice(0, 2000);
        if (!front || !back) continue;

        const hint = fields[2] ? fields[2].trim().slice(0, 1000) || null : null;
        const isCloze = /\{\{c\d+::.+?\}\}/.test(front);

        cards.push({
          front,
          back,
          cardType: isCloze ? "cloze" : "basic",
          difficulty: "medium",
          hint,
        });
      }

      if (cards.length === 0) {
        throw new ImportParseError("No non-empty cards found inside this .apkg archive.");
      }

      return { deckName, cards };
    } finally {
      db.close();
    }
  } finally {
    fs.rmSync(tempDbPath, { force: true });
  }
}

export function capImportPreview<T>(items: T[]): {
  items: T[];
  totalDetected: number;
  truncated: boolean;
} {
  return {
    items: items.slice(0, MAX_IMPORT_PREVIEW_ROWS),
    totalDetected: items.length,
    truncated: items.length > MAX_IMPORT_PREVIEW_ROWS,
  };
}

const escapeDelimitedCell = (
  value: string,
  delimiter: "," | "\t",
): string => {
  const needsQuotes =
    value.includes(delimiter) ||
    value.includes('"') ||
    value.includes("\n") ||
    value.includes("\r");
  if (!needsQuotes) return value;
  return `"${value.replace(/"/g, '""')}"`;
};

export function formatCardsToDelimited(
  cards: Array<{
    front: string;
    back: string;
    cardType?: string;
    difficulty?: string;
    hint?: string | null;
    explanation?: string | null;
    metadata?: { phonetic?: string } | null;
  }>,
  delimiter: "," | "\t",
): string {
  const headers = [
    "front",
    "back",
    "card_type",
    "difficulty",
    "hint",
    "explanation",
    "phonetic",
  ];

  const lines = [headers.join(delimiter)];
  for (const card of cards) {
    const cells = [
      card.front ?? "",
      card.back ?? "",
      card.cardType ?? "basic",
      card.difficulty ?? "medium",
      card.hint ?? "",
      card.explanation ?? "",
      card.metadata?.phonetic ?? "",
    ].map((cell) => escapeDelimitedCell(String(cell), delimiter));
    lines.push(cells.join(delimiter));
  }

  return lines.join("\n");
}

export function sanitizeDownloadFilename(name: string): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "flashlearn-deck";
}
