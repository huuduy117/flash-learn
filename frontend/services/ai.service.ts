import apiClient from "@/lib/api-client";
import type { CardMetadata, CardState, CardType } from "@/lib/types";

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

    if (data.topic.length > 200) {
      throw new Error("Topic must be less than 200 characters");
    }

    const count = Math.min(Math.max(data.count || 5, 1), 20);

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
    } catch (error: any) {
      const message =
        error.response?.data?.message ||
        error.message ||
        "Failed to generate cards";
      throw new Error(message);
    }
  },
};
