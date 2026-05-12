import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { cardService } from "@/services/card.service";
import { queryKeys } from "@/lib/query-keys";
import type { Flashcard } from "@/lib/types";

export function useDeckCards(deckId: number) {
  return useQuery({
    queryKey: queryKeys.cards.byDeck(deckId),
    queryFn: () => cardService.getCards(deckId),
    enabled: !!deckId,
  });
}

export function useDueCards(deckId: number) {
  return useQuery({
    queryKey: queryKeys.cards.due(deckId),
    queryFn: () => cardService.getDueCards(deckId),
    enabled: !!deckId,
  });
}

export function useCreateCard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      deckId: number;
      front: string;
      back: string;
      difficulty: "easy" | "medium" | "hard";
    }) => cardService.createCard(data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.cards.byDeck(variables.deckId),
      });
      // Also invalidate deck details because cardCount increased
      queryClient.invalidateQueries({
        queryKey: queryKeys.decks.detail(variables.deckId),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.decks.list() });
    },
  });
}

export function useUpdateCard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) =>
      cardService.updateCard(id, data),
    onSuccess: (response, variables) => {
      // Assuming response contains the updated card or we can infer deckId from somewhere
      // In this app, cards fetch by deckId, we might need to invalidate all cards if we don't know the deckId
      queryClient.invalidateQueries({ queryKey: queryKeys.cards.all });
    },
  });
}

export function useDeleteCard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => cardService.deleteCard(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.cards.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.decks.all });
    },
  });
}

export function useReviewCard() {
  const queryClient = useQueryClient();
  return useMutation({
    // Optimistic caching handled at page level, invalidate in background
    mutationFn: ({
      id,
      difficulty,
    }: {
      id: number;
      difficulty: "easy" | "medium" | "hard";
    }) => cardService.reviewCard(id, difficulty),
    onSuccess: () => {
      // Invalidate all card queries since next_review changed
      queryClient.invalidateQueries({ queryKey: queryKeys.cards.all });
    },
  });
}
