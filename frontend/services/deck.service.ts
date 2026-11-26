import apiClient from "@/lib/api-client";
import { Deck, DeckType } from "@/lib/types";
import { getErrorMessage } from "@/lib/error-handler";

export interface CreateDeckRequest {
  name: string;
  topic?: string;
  description?: string;
  color?: string;
  deckType?: DeckType;
  sourceLang?: string | null;
  targetLang?: string | null;
  level?: string | null;
  tags?: string[];
  isPublic?: boolean;
}

export interface UpdateDeckRequest {
  name: string;
  topic?: string;
  description?: string;
  color?: string;
  deckType?: DeckType;
  sourceLang?: string | null;
  targetLang?: string | null;
  level?: string | null;
  tags?: string[];
  isPublic?: boolean;
}

function mapDeckResponse(d: any): Deck {
  return {
    id: String(d.id),
    name: d.name || d.title || "",
    topic: d.topic || "",
    description: d.description || "",
    deckType: d.deckType === "language" ? "language" : "knowledge",
    sourceLang: d.sourceLang ?? null,
    targetLang: d.targetLang ?? null,
    level: d.level ?? null,
    tags: Array.isArray(d.tags) ? d.tags : [],
    isPublic: Boolean(d.isPublic),
    cardCount: Number(d.cardCount || 0),
    dueCount: Number(d.dueCount ?? 0),
    newCount: Number(d.newCount ?? 0),
    masteredCount: Number(d.masteredCount ?? 0),
    createdAt: d.createdAt ? new Date(d.createdAt) : new Date(),
    lastStudied: d.lastStudied ? new Date(d.lastStudied) : undefined,
    color: d.color || undefined,
  };
}

export const deckService = {
  async createDeck(data: CreateDeckRequest) {
    try {
      if (!data.name || data.name.trim().length === 0) {
        throw new Error("Deck name is required");
      }

      const response = await apiClient.post("/api/decks", data);
      return response.data;
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },

  async getDecks() {
    try {
      const response = await apiClient.get<{ message: string; decks: any[] }>(
        "/api/decks",
      );
      return response.data.decks.map(mapDeckResponse);
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },

  async getDeck(id: number) {
    try {
      const response = await apiClient.get(`/api/decks/${id}`);
      return mapDeckResponse(response.data.deck);
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },

  async updateDeck(id: number, data: UpdateDeckRequest) {
    try {
      if (!data.name || data.name.trim().length === 0) {
        throw new Error("Deck name is required");
      }

      const response = await apiClient.put(`/api/decks/${id}`, data);
      return mapDeckResponse(response.data.deck);
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },

  async deleteDeck(id: number) {
    try {
      const response = await apiClient.delete(`/api/decks/${id}`);
      return response.data;
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },
};
