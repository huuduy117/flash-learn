/**
 * Custom hook for managing deck data with automatic refetching and error handling
 * This can be enhanced to use React Query for production
 */

import { useCallback, useState, useEffect } from "react";
import { Deck } from "@/lib/types";
import { deckService } from "@/services/deck.service";
import { getErrorMessage } from "@/lib/error-handler";

export const useDecks = () => {
  const [decks, setDecks] = useState<Deck[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchDecks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const fetchedDecks = await deckService.getDecks();
      setDecks(fetchedDecks);
    } catch (err) {
      const errorMsg = getErrorMessage(err);
      setError(errorMsg);
      setDecks([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const createDeck = useCallback(async (data: any) => {
    try {
      const response = await deckService.createDeck(data);
      const newDeck = {
        id: String(response.deck.id),
        name: response.deck.name,
        topic: response.deck.topic,
        description: response.deck.description,
        cardCount: 0,
        color: response.deck.color,
      };
      // Optimistic update
      setDecks((prev) => [newDeck, ...prev]);
      return newDeck;
    } catch (err) {
      throw new Error(getErrorMessage(err));
    }
  }, []);

  const updateDeck = useCallback(async (id: number, data: any) => {
    try {
      const response = await deckService.updateDeck(id, data);
      const updatedDeck = response.deck;
      // Update state with new deck data
      setDecks((prev) =>
        prev.map((d) => (String(d.id) === String(id) ? updatedDeck : d)),
      );
      return updatedDeck;
    } catch (err) {
      throw new Error(getErrorMessage(err));
    }
  }, []);

  const deleteDeck = useCallback(async (id: number) => {
    try {
      await deckService.deleteDeck(id);
      // Optimistic delete
      setDecks((prev) => prev.filter((d) => String(d.id) !== String(id)));
    } catch (err) {
      throw new Error(getErrorMessage(err));
    }
  }, []);

  const refetch = useCallback(() => {
    return fetchDecks();
  }, [fetchDecks]);

  return {
    decks,
    loading,
    error,
    fetchDecks,
    createDeck,
    updateDeck,
    deleteDeck,
    refetch,
  };
};
