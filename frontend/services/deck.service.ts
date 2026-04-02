import apiClient from "@/lib/api-client";
import { Deck } from "@/lib/types";
import { getErrorMessage } from "@/lib/error-handler";

export interface CreateDeckRequest {
  name: string;
  topic?: string;
  description?: string;
  color?: string;
}

export interface UpdateDeckRequest {
  name: string;
  topic?: string;
  description?: string;
  color?: string;
}

export const deckService = {
  async createDeck(data: CreateDeckRequest) {
    try {
      if (!data.name || data.name.trim().length === 0) {
        throw new Error("Deck name is required");
      }

      const response = await apiClient.post("/decks", data);
      return response.data;
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },

  async getDecks() {
    try {
      const response = await apiClient.get<{ message: string; decks: any[] }>(
        "/decks",
      );
      return response.data.decks.map((d) => ({
        id: String(d.id),
        name: d.name || d.title || "",
        topic: d.topic || "",
        description: d.description || "",
        cardCount: Number(d.cardCount || 0),
        createdAt: d.createdAt ? new Date(d.createdAt) : new Date(),
        lastStudied: d.lastStudied ? new Date(d.lastStudied) : undefined,
        color: d.color || undefined,
      })) as Deck[];
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },

  async getDeck(id: number) {
    try {
      const response = await apiClient.get(`/decks/${id}`);
      const d = response.data.deck;
      return {
        id: String(d.id),
        name: d.name || d.title || "",
        topic: d.topic || "",
        description: d.description || "",
        cardCount: Number(d.cardCount || 0),
        createdAt: d.createdAt ? new Date(d.createdAt) : new Date(),
        lastStudied: d.lastStudied ? new Date(d.lastStudied) : undefined,
        color: d.color || undefined,
      } as Deck;
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },

  async updateDeck(id: number, data: UpdateDeckRequest) {
    try {
      if (!data.name || data.name.trim().length === 0) {
        throw new Error("Deck name is required");
      }

      const response = await apiClient.put(`/decks/${id}`, data);
      const d = response.data.deck;

      return {
        id: String(d.id),
        name: d.name || "",
        topic: d.topic || "",
        description: d.description || "",
        cardCount: Number(d.cardCount || 0),
        createdAt: d.createdAt ? new Date(d.createdAt) : new Date(),
        lastStudied: d.lastStudied ? new Date(d.lastStudied) : undefined,
        color: d.color || undefined,
      } as Deck;
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },

  async deleteDeck(id: number) {
    try {
      const response = await apiClient.delete(`/decks/${id}`);
      return response.data;
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },
};
