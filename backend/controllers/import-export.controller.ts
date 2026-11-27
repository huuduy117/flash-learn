import { Response } from "express";
import { AuthRequest } from "../middleware/auth";
import {
  createDeck,
  createCardsBulk,
  getCardsByDeckId,
  getDeckById,
} from "../db/queries";
import {
  ImportParseError,
  capImportPreview,
  formatCardsToDelimited,
  parseAnkiApkg,
  parseDelimitedText,
  parseJsonImport,
  parseQuizletText,
  sanitizeDownloadFilename,
  suggestColumnMapping,
} from "../services/import-export.service";
import { logger } from "../logger";
import type { ImportCommitInput } from "../shared/schemas";

export const previewImportController = async (
  req: AuthRequest,
  res: Response,
) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const file = (req as any).file as Express.Multer.File | undefined;
    const body = (req.body ?? {}) as {
      format?: string;
      rawText?: string;
      termSeparator?: string;
      cardSeparator?: string;
    };

    if (file) {
      const ext = file.originalname.split(".").pop()?.toLowerCase() ?? "";

      if (ext === "apkg") {
        const parsed = await parseAnkiApkg(file.buffer);
        const capped = capImportPreview(parsed.cards);
        return res.json({
          sourceFormat: "apkg",
          deckMeta: parsed.deckName ? { name: parsed.deckName } : undefined,
          cards: capped.items,
          totalDetected: capped.totalDetected,
          truncated: capped.truncated,
        });
      }

      const rawText = file.buffer.toString("utf8");

      if (ext === "json" || file.mimetype === "application/json") {
        const parsed = parseJsonImport(rawText);
        const capped = capImportPreview(parsed.cards);
        return res.json({
          sourceFormat: "json",
          deckMeta: parsed.deckMeta,
          cards: capped.items,
          totalDetected: capped.totalDetected,
          truncated: capped.truncated,
        });
      }

      if (ext === "csv" || ext === "tsv" || ext === "txt") {
        const explicitDelim = ext === "tsv" ? "\t" : ext === "csv" ? "," : undefined;
        const { delimiter, rows } = parseDelimitedText(rawText, explicitDelim);
        const { headers, dataRows, mapping } = suggestColumnMapping(rows);

        return res.json({
          sourceFormat: delimiter === "\t" ? "tsv" : "csv",
          delimiter,
          columns: headers,
          rawRows: dataRows.slice(0, 500),
          mapping,
          cards: [],
          totalDetected: dataRows.length,
          truncated: dataRows.length > 500,
        });
      }

      return res.status(400).json({
        message: "Unsupported file extension. Upload .csv, .tsv, .txt, .json, or .apkg.",
        code: "UNSUPPORTED_IMPORT_FORMAT",
      });
    }

    const rawText = body.rawText?.toString() ?? "";
    const format = (body.format || "csv").toLowerCase();

    if (format === "json") {
      const parsed = parseJsonImport(rawText);
      const capped = capImportPreview(parsed.cards);
      return res.json({
        sourceFormat: "json",
        deckMeta: parsed.deckMeta,
        cards: capped.items,
        totalDetected: capped.totalDetected,
        truncated: capped.truncated,
      });
    }

    if (format === "quizlet") {
      const cards = parseQuizletText(
        rawText,
        body.termSeparator || "auto",
        body.cardSeparator || "\n",
      );
      const capped = capImportPreview(cards);
      return res.json({
        sourceFormat: "quizlet",
        cards: capped.items,
        totalDetected: capped.totalDetected,
        truncated: capped.truncated,
      });
    }

    const explicitDelim = format === "tsv" ? "\t" : undefined;
    const { delimiter, rows } = parseDelimitedText(rawText, explicitDelim);
    const { headers, dataRows, mapping } = suggestColumnMapping(rows);

    return res.json({
      sourceFormat: delimiter === "\t" ? "tsv" : "csv",
      delimiter,
      columns: headers,
      rawRows: dataRows.slice(0, 500),
      mapping,
      cards: [],
      totalDetected: dataRows.length,
      truncated: dataRows.length > 500,
    });
  } catch (error) {
    if (error instanceof ImportParseError) {
      return res.status(error.status).json({
        message: error.message,
        code: "IMPORT_PARSE_FAILED",
      });
    }
    logger.error({ err: error, userId: req.userId }, "import_preview_failed");
    return res.status(500).json({
      message: "Failed to parse import preview",
      code: "IMPORT_PREVIEW_FAILED",
    });
  }
};

export const commitImportController = async (
  req: AuthRequest,
  res: Response,
) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const { deckId, newDeck, cards } = req.body as ImportCommitInput;
    let targetDeckId = deckId;

    if (targetDeckId) {
      const existing = await getDeckById(targetDeckId);
      if (!existing) {
        return res
          .status(404)
          .json({ message: "Deck not found", code: "DECK_NOT_FOUND" });
      }
      if (existing.user_id !== userId) {
        return res.status(403).json({ message: "Forbidden", code: "FORBIDDEN" });
      }
    } else if (newDeck) {
      const normalizedTags = Array.isArray(newDeck.tags)
        ? newDeck.tags
        : typeof newDeck.tags === "string"
          ? newDeck.tags
              .split(",")
              .map((t) => t.trim().toLowerCase())
              .filter(Boolean)
          : [];

      const createdDeck = await createDeck(
        userId,
        newDeck.name,
        newDeck.topic || "",
        newDeck.description || "",
        newDeck.color,
        {
          deckType: newDeck.deckType ?? "knowledge",
          sourceLang: newDeck.sourceLang ?? null,
          targetLang: newDeck.targetLang ?? null,
          level: newDeck.level ?? null,
          tags: normalizedTags,
          isPublic: newDeck.isPublic ?? false,
        },
      );
      targetDeckId = createdDeck.insertId;
    }

    if (!targetDeckId) {
      return res.status(400).json({
        message: "Target deck is required",
        code: "DECK_REQUIRED",
      });
    }

    const createdCards = await createCardsBulk(
      targetDeckId,
      cards.map((card) => ({
        front: card.front,
        back: card.back,
        difficulty: card.difficulty ?? "medium",
        extras: {
          cardType: card.cardType ?? "basic",
          hint: card.hint ?? null,
          explanation: card.explanation ?? null,
          imageUrl: card.imageUrl ?? null,
          audioUrl: card.audioUrl ?? null,
          metadata: card.metadata ?? {},
        },
      })),
    );

    logger.info(
      { userId, deckId: targetDeckId, count: createdCards.length },
      "deck_import_committed",
    );

    return res.status(201).json({
      message: `Imported ${createdCards.length} cards`,
      deckId: targetDeckId,
      importedCount: createdCards.length,
    });
  } catch (error) {
    logger.error({ err: error, userId: req.userId }, "import_commit_failed");
    return res.status(500).json({
      message: "Failed to save imported cards",
      code: "IMPORT_COMMIT_FAILED",
    });
  }
};

export const exportDeckController = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const deckId = Number((req as any).validatedParams?.id ?? req.params.id);
    const deck = await getDeckById(deckId);
    if (!deck) {
      return res
        .status(404)
        .json({ message: "Deck not found", code: "DECK_NOT_FOUND" });
    }
    if (deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden", code: "FORBIDDEN" });
    }

    const rows = await getCardsByDeckId(deckId);
    const format = String(req.query.format ?? "json").toLowerCase();
    const baseName = sanitizeDownloadFilename(deck.name);

    const mappedCards = rows.map((c: any) => ({
      front: c.front,
      back: c.back,
      cardType: c.card_type ?? "basic",
      difficulty: c.difficulty ?? "medium",
      hint: c.hint ?? null,
      explanation: c.explanation ?? null,
      metadata: c.metadata ?? {},
    }));

    if (format === "csv" || format === "tsv") {
      const delim = format === "tsv" ? "\t" : ",";
      const content = formatCardsToDelimited(mappedCards, delim);
      res.setHeader(
        "Content-Type",
        format === "tsv"
          ? "text/tab-separated-values; charset=utf-8"
          : "text/csv; charset=utf-8",
      );
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${baseName}.${format}"`,
      );
      return res.send(`\uFEFF${content}`);
    }

    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${baseName}.json"`,
    );
    return res.send(
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          deck: {
            name: deck.name,
            topic: deck.topic,
            description: deck.description,
            deckType: deck.deck_type ?? "knowledge",
            sourceLang: deck.source_lang ?? null,
            targetLang: deck.target_lang ?? null,
            level: deck.level ?? null,
            tags: deck.tags ?? [],
          },
          cards: mappedCards,
        },
        null,
        2,
      ),
    );
  } catch (error) {
    logger.error({ err: error, userId: req.userId }, "export_deck_failed");
    return res.status(500).json({
      message: "Failed to export deck",
      code: "EXPORT_DECK_FAILED",
    });
  }
};
