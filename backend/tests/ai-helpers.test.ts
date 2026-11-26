import { describe, expect, it } from "vitest";
import { deflateSync } from "node:zlib";
import { extractJsonValue } from "../services/ai/openrouter.client";
import {
  DocumentParseError,
  extractTextFromFile,
  MAX_EXTRACTED_CHARS,
} from "../services/ai/document-parser";
import {
  parseCoachResponse,
  parseExplainResponse,
  parseLearningPathResponse,
  parsePreviewResponse,
  parseRoleplayResponse,
} from "../services/ai/prompts";

describe("extractJsonValue", () => {
  it("parses JSON wrapped in markdown code fences and surrounding prose", () => {
    const raw = `Here are your flashcards:\n\`\`\`json\n{"summary":"Short recap","cards":[{"question":"Q1","answer":"A1"}]}\n\`\`\`\nHope this helps!`;
    const parsed = extractJsonValue(raw) as any;
    expect(parsed.summary).toBe("Short recap");
    expect(parsed.cards).toHaveLength(1);
  });

  it("respects braces and brackets inside JSON string literals", () => {
    const raw = `Result: {"explanation":"Use {{c1::hooks}} and array [1, 2] cleanly","keyPoints":["Handle \\"quotes\\" inside strings"]} done.`;
    const parsed = extractJsonValue(raw) as any;
    expect(parsed.explanation).toContain("{{c1::hooks}}");
    expect(parsed.keyPoints[0]).toContain('"quotes"');
  });

  it("throws when no JSON structure is present", () => {
    expect(() => extractJsonValue("plain text with no braces")).toThrow();
  });
});

describe("extractTextFromFile", () => {
  it("extracts UTF-8 text from .txt and .md files and strips BOM", () => {
    const content = "\uFEFF# HTTP Caching\n\nCache-Control headers control browser and CDN caching behavior.";
    const res = extractTextFromFile(
      Buffer.from(content, "utf8"),
      "text/markdown",
      "notes.md",
    );
    expect(res.fileType).toBe("md");
    expect(res.truncated).toBe(false);
    expect(res.text.startsWith("# HTTP Caching")).toBe(true);
  });

  it("extracts text from compressed FlateDecode PDF streams", () => {
    const streamBody =
      "BT /F1 12 Tf 72 720 Td (Spaced repetition strengthens long term memory recall.) Tj [(Active) -200 (recall) -200 (works)] TJ ET";
    const compressed = deflateSync(Buffer.from(streamBody, "latin1"));
    const pdfBuffer = Buffer.concat([
      Buffer.from("%PDF-1.4\n1 0 obj << /Length 100 /Filter /FlateDecode >>\nstream\n", "latin1"),
      compressed,
      Buffer.from("\nendstream\nendobj\n%%EOF", "latin1"),
    ]);

    const res = extractTextFromFile(
      pdfBuffer,
      "application/pdf",
      "lecture.pdf",
    );
    expect(res.fileType).toBe("pdf");
    expect(res.text).toContain("Spaced repetition strengthens long term memory recall.");
    expect(res.text).toContain("Active recall works");
  });

  it("throws descriptive DocumentParseError on empty/scanned PDFs and unsupported extensions", () => {
    const emptyPdf = Buffer.from("%PDF-1.4\n1 0 obj << >> endobj\n%%EOF", "latin1");
    expect(() =>
      extractTextFromFile(emptyPdf, "application/pdf", "scan.pdf"),
    ).toThrow(DocumentParseError);

    expect(() =>
      extractTextFromFile(Buffer.from("hello world 1234567890123456"), "application/octet-stream", "archive.zip"),
    ).toThrow(DocumentParseError);
  });

  it("truncates documents exceeding MAX_EXTRACTED_CHARS", () => {
    const huge = "A".repeat(MAX_EXTRACTED_CHARS + 500);
    const res = extractTextFromFile(
      Buffer.from(huge, "utf8"),
      "text/plain",
      "huge.txt",
    );
    expect(res.truncated).toBe(true);
    expect(res.text.length).toBe(MAX_EXTRACTED_CHARS);
  });
});

describe("AI prompt response parsers", () => {
  it("normalizes preview, explain, coach, roleplay, and learning path payloads", () => {
    const preview = parsePreviewResponse(
      {
        summary: "Core concepts",
        cards: [{ question: "What is B-Tree?", answer: "Balanced search tree", hint: "Disk index" }],
      },
      5,
    );
    expect(preview.summary).toBe("Core concepts");
    expect(preview.cards).toHaveLength(1);

    const explain = parseExplainResponse(
      {
        title: "Simple Intuition",
        explanation: "Think of it like a phonebook index.",
        keyPoints: ["Fast lookup"],
        examples: ["PostgreSQL default index"],
      },
      "eli5",
    );
    expect(explain.style).toBe("eli5");
    expect(explain.keyPoints).toEqual(["Fast lookup"]);

    const coach = parseCoachResponse(
      {
        score: 92,
        verdict: "excellent",
        strengths: ["Natural phrasing"],
        improvements: [],
        correctedOrIdeal: "I'd like an iced latte, please.",
        tips: ["Keep using polite forms"],
      },
      "sentence",
    );
    expect(coach.score).toBe(92);
    expect(coach.verdict).toBe("excellent");

    const roleplay = parseRoleplayResponse({
      reply: "いらっしゃいませ！ご注文はお決まりですか？",
      translation: "Welcome! Have you decided on your order?",
      feedback: "Great natural greeting!",
      suggestedCards: [
        { front: "ご注文", back: "Your order", phonetic: "ごちゅうもん" },
      ],
    });
    expect(roleplay.suggestedCards).toHaveLength(1);

    const path = parseLearningPathResponse(
      {
        title: "Travel Japanese",
        overview: "4 practical modules",
        modules: [
          {
            title: "Cafe & Dining",
            topic: "Ordering food",
            description: "Essential dining phrases",
            objectives: ["Order drinks politely"],
            cards: [{ question: "お水", answer: "Water" }],
          },
        ],
      },
      "Travel Japanese",
      4,
    );
    expect(path.modules).toHaveLength(1);
    expect(path.modules[0].cards[0].question).toBe("お水");
  });
});
