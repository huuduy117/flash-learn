import apiClient from "@/lib/api-client";
import { triggerBlobDownload } from "@/lib/download";
import { getErrorMessage } from "@/lib/error-handler";
import type { DraftFlashcard } from "@/lib/types";
import type { ImportCommitInput } from "@/lib/shared/schemas";

export interface ColumnMappingSuggestion {
  hasHeader: boolean;
  frontIndex: number;
  backIndex: number;
  hintIndex: number | null;
  explanationIndex: number | null;
  phoneticIndex: number | null;
}

export interface ImportPreviewResponse {
  sourceFormat: "csv" | "tsv" | "quizlet" | "json" | "apkg";
  delimiter?: "," | "\t" | ";";
  columns?: string[];
  rawRows?: string[][];
  mapping?: ColumnMappingSuggestion;
  deckMeta?: {
    name?: string;
    topic?: string;
    description?: string;
    deckType?: "language" | "knowledge";
    sourceLang?: string | null;
    targetLang?: string | null;
    level?: string | null;
    tags?: string[];
  };
  cards: DraftFlashcard[];
  totalDetected: number;
  truncated: boolean;
}

export const importExportService = {
  async previewFile(file: File): Promise<ImportPreviewResponse> {
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await apiClient.post<ImportPreviewResponse>(
        "/api/decks/import/preview",
        formData,
        { headers: { "Content-Type": "multipart/form-data" } },
      );
      return response.data;
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },

  async previewText(payload: {
    format: "csv" | "tsv" | "quizlet" | "json";
    rawText: string;
    termSeparator?: string;
    cardSeparator?: string;
  }): Promise<ImportPreviewResponse> {
    try {
      const response = await apiClient.post<ImportPreviewResponse>(
        "/api/decks/import/preview",
        payload,
      );
      return response.data;
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },

  async commitImport(
    payload: ImportCommitInput,
  ): Promise<{ message: string; deckId: number; importedCount: number }> {
    try {
      const response = await apiClient.post<{
        message: string;
        deckId: number;
        importedCount: number;
      }>("/api/decks/import/commit", payload);
      return response.data;
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },

  async downloadDeckExport(
    deckId: number | string,
    format: "json" | "csv" | "tsv",
    filenameBase = `deck-${deckId}`,
  ): Promise<void> {
    try {
      const response = await apiClient.get<Blob>(
        `/api/decks/${deckId}/export?format=${format}`,
        { responseType: "blob" },
      );
      triggerBlobDownload(response.data, `${filenameBase}.${format}`);
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },
};
