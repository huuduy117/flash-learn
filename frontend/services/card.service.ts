import apiClient from "@/lib/api-client";
import { Flashcard } from "@/lib/types";
import { getErrorMessage } from "@/lib/error-handler";

export interface CreateCardRequest {
  deckId: number;
  front: string;
  back: string;
  difficulty?: "easy" | "medium" | "hard";
}

export interface UpdateCardRequest {
  front: string;
  back: string;
  difficulty?: "easy" | "medium" | "hard";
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

  async reviewCard(id: number, difficulty: "easy" | "medium" | "hard") {
    try {
      const response = await apiClient.post(`/api/cards/${id}/review`, {
        difficulty,
      });
      return response.data;
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },
};
