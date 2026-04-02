/**
 * Custom hook for managing flashcard data
 */

import { useCallback, useState } from "react";
import { Flashcard } from "@/lib/types";
import { cardService } from "@/services/card.service";
import { getErrorMessage } from "@/lib/error-handler";

export const useCards = (deckId: number) => {
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchCards = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const fetchedCards = await cardService.getCards(deckId);
      setCards(fetchedCards);
    } catch (err) {
      const errorMsg = getErrorMessage(err);
      setError(errorMsg);
      setCards([]);
    } finally {
      setLoading(false);
    }
  }, [deckId]);

  const createCard = useCallback(async (data: any) => {
    try {
      const response = await cardService.createCard(data);
      const newCard = response.card;
      // Optimistic update
      setCards((prev) => [newCard, ...prev]);
      return newCard;
    } catch (err) {
      throw new Error(getErrorMessage(err));
    }
  }, []);

  const updateCard = useCallback(async (id: number, data: any) => {
    try {
      const response = await cardService.updateCard(id, data);
      const updatedCard = response.card;
      // Update state with new card data
      setCards((prev) =>
        prev.map((c) => (String(c.id) === String(id) ? updatedCard : c)),
      );
      return updatedCard;
    } catch (err) {
      throw new Error(getErrorMessage(err));
    }
  }, []);

  const deleteCard = useCallback(async (id: number) => {
    try {
      await cardService.deleteCard(id);
      // Optimistic delete
      setCards((prev) => prev.filter((c) => String(c.id) !== String(id)));
    } catch (err) {
      throw new Error(getErrorMessage(err));
    }
  }, []);

  const reviewCard = useCallback(
    async (id: number, difficulty: "easy" | "medium" | "hard") => {
      try {
        await cardService.reviewCard(id, difficulty);
        // Update card difficulty
        setCards((prev) =>
          prev.map((c) =>
            String(c.id) === String(id) ? { ...c, difficulty } : c,
          ),
        );
      } catch (err) {
        throw new Error(getErrorMessage(err));
      }
    },
    [],
  );

  const refetch = useCallback(() => {
    return fetchCards();
  }, [fetchCards]);

  return {
    cards,
    loading,
    error,
    fetchCards,
    createCard,
    updateCard,
    deleteCard,
    reviewCard,
    refetch,
  };
};
