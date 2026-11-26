import apiClient from "@/lib/api-client";
import {
  CardMetadata,
  CardType,
  Flashcard,
  ReviewRating,
  StudyCardItem,
} from "@/lib/types";
import { getErrorMessage } from "@/lib/error-handler";

export interface CreateCardRequest {
  deckId: number;
  front: string;
  back: string;
  difficulty?: "easy" | "medium" | "hard";
  cardType?: CardType;
  hint?: string | null;
  explanation?: string | null;
  imageUrl?: string | null;
  audioUrl?: string | null;
  metadata?: CardMetadata;
}

export interface UpdateCardRequest {
  front: string;
  back: string;
  difficulty?: "easy" | "medium" | "hard";
  cardType?: CardType;
  hint?: string | null;
  explanation?: string | null;
  imageUrl?: string | null;
  audioUrl?: string | null;
  metadata?: CardMetadata;
}

export const cardService = {
  async createCard(data: CreateCardRequest) {
    try {
      if (!data.front?.trim() || !data.back?.trim()) {
        throw new Error("Front and back content are required");
      }

      const response = await apiClient.post("/api/cards", data);
      return response.data;
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },

  async bulkCreateCards(
    deckId: number,
    cards: Array<Omit<CreateCardRequest, "deckId">>,
  ): Promise<{ message: string; count: number; cards: Flashcard[] }> {
    try {
      const response = await apiClient.post<{
        message: string;
        count: number;
        cards: Flashcard[];
      }>("/api/cards/bulk", {
        deckId,
        cards,
      });
      return response.data;
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },

  async getCards(deckId: number) {
    try {
      const response = await apiClient.get<{
        message: string;
        cards: Flashcard[];
      }>(`/api/cards/deck/${deckId}`);
      return response.data.cards;
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },

  async getDueCards(deckId: number) {
    try {
      const response = await apiClient.get<{
        message: string;
        cards: Flashcard[];
      }>(`/api/cards/deck/${deckId}/due`);
      return response.data.cards;
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },

  async getTodayDueCards(limit: number = 100): Promise<StudyCardItem[]> {
    try {
      const response = await apiClient.get<{
        message: string;
        cards: StudyCardItem[];
      }>("/api/cards/due/today", { params: { limit } });
      return response.data.cards;
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },

  async getCard(id: number) {
    try {
      const response = await apiClient.get(`/api/cards/${id}`);
      return response.data.card;
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },

  async updateCard(id: number, data: UpdateCardRequest) {
    try {
      if (!data.front?.trim() || !data.back?.trim()) {
        throw new Error("Front and back content are required");
      }

      const response = await apiClient.put(`/api/cards/${id}`, data);
      return response.data;
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },

  async deleteCard(id: number) {
    try {
      const response = await apiClient.delete(`/api/cards/${id}`);
      return response.data;
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },

  async reviewCard(id: number, rating: ReviewRating, responseTimeMs?: number) {
    try {
      const response = await apiClient.post(`/api/cards/${id}/review`, {
        rating,
        responseTimeMs,
      });
      return response.data;
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },

  async uploadImage(file: File): Promise<string> {
    try {
      const formData = new FormData();
      formData.append("image", file);
      const response = await apiClient.post<{ imageUrl: string }>(
        "/api/cards/upload-image",
        formData,
        {
          headers: { "Content-Type": "multipart/form-data" },
        },
      );
      return response.data.imageUrl;
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },
};
