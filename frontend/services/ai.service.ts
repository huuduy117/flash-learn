import apiClient from "@/lib/api-client";
import { getErrorMessage } from "@/lib/error-handler";
import type {
  AiCoachMode,
  AiCoachResponse,
  AiExplainResponse,
  AiExplainStyle,
  AiPreviewResponse,
  AiRoleplayResponse,
  CardMetadata,
  CardState,
  CardType,
  DeckType,
  GeneratedLearningPath,
  SavedLearningPath,
} from "@/lib/types";

export interface GenerateCardsRequest {
  deckId: number;
  topic: string;
  count?: number;
}

export interface GenerateCardsResponse {
  message: string;
  code: string;
  cards: Array<{
    id: string;
    deckId: string;
    front: string;
    back: string;
    cardType?: CardType;
    hint?: string | null;
    explanation?: string | null;
    imageUrl?: string | null;
    audioUrl?: string | null;
    metadata?: CardMetadata;
    difficulty: string;
    repetitions: number;
    easeFactor: number;
    intervalDays?: number;
    lapses?: number;
    state?: CardState;
    nextReview: string | null;
    createdAt: string;
  }>;
  generatedCount: number;
  requestedCount: number;
}

export const aiService = {
  async generateCards(
    data: GenerateCardsRequest,
  ): Promise<GenerateCardsResponse> {
    if (!data.topic || data.topic.trim().length === 0) {
      throw new Error("Topic cannot be empty");
    }

    if (data.topic.length > 500) {
      throw new Error("Topic must be less than 500 characters");
    }

    const count = Math.min(Math.max(data.count || 5, 1), 15);

    try {
      const response = await apiClient.post<GenerateCardsResponse>(
        "/api/ai/generate",
        {
          ...data,
          topic: data.topic.trim(),
          count,
        },
      );

      return response.data;
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },

  async previewCards(data: {
    deckId: number;
    mode: "topic" | "text";
    topic?: string;
    sourceText?: string;
    count?: number;
  }): Promise<AiPreviewResponse> {
    try {
      const response = await apiClient.post<AiPreviewResponse>(
        "/api/ai/preview",
        data,
      );
      return response.data;
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },

  async previewCardsFromFile(
    deckId: number,
    file: File,
    count = 6,
  ): Promise<AiPreviewResponse> {
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("deckId", String(deckId));
      formData.append("count", String(count));

      const response = await apiClient.post<AiPreviewResponse>(
        "/api/ai/preview-file",
        formData,
        {
          headers: { "Content-Type": "multipart/form-data" },
        },
      );
      return response.data;
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },

  async explainCard(
    cardId: number,
    style: AiExplainStyle,
  ): Promise<AiExplainResponse> {
    try {
      const response = await apiClient.post<AiExplainResponse>(
        "/api/ai/explain",
        { cardId, style },
      );
      return response.data;
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },

  async evaluateCoach(data: {
    cardId: number;
    mode: AiCoachMode;
    userResponse: string;
  }): Promise<AiCoachResponse> {
    try {
      const response = await apiClient.post<AiCoachResponse>(
        "/api/ai/coach",
        data,
      );
      return response.data;
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },

  async roleplayTurn(data: {
    deckId: number;
    scenario?: string;
    messages: Array<{ role: "user" | "assistant"; content: string }>;
  }): Promise<AiRoleplayResponse> {
    try {
      const response = await apiClient.post<AiRoleplayResponse>(
        "/api/ai/roleplay",
        data,
      );
      return response.data;
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },

  async generateLearningPath(data: {
    goal: string;
    track: DeckType;
    sourceLang?: string | null;
    targetLang?: string | null;
    level?: string | null;
    moduleCount?: number;
  }): Promise<{ message: string; model: string; path: GeneratedLearningPath }> {
    try {
      const response = await apiClient.post<{
        message: string;
        model: string;
        path: GeneratedLearningPath;
      }>("/api/ai/paths/generate", data);
      return response.data;
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },

  async applyLearningPath(
    path: GeneratedLearningPath,
  ): Promise<{
    message: string;
    path: SavedLearningPath;
    decks: Array<{ id: string; name: string; topic: string; cardCount: number }>;
  }> {
    try {
      const response = await apiClient.post<{
        message: string;
        path: SavedLearningPath;
        decks: Array<{ id: string; name: string; topic: string; cardCount: number }>;
      }>("/api/ai/paths/apply", path);
      return response.data;
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },

  async getLearningPaths(): Promise<SavedLearningPath[]> {
    try {
      const response = await apiClient.get<{ paths: SavedLearningPath[] }>(
        "/api/ai/paths",
      );
      return response.data.paths ?? [];
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },

  async deleteLearningPath(id: number): Promise<void> {
    try {
      await apiClient.delete(`/api/ai/paths/${id}`);
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },
};
