import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  cardService,
  type CreateCardRequest,
  type UpdateCardRequest,
} from "@/services/card.service";
import { queryKeys } from "@/lib/query-keys";
import type { Flashcard, ReviewRating } from "@/lib/types";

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

export function useTodayDueCards(limit: number = 100) {
  return useQuery({
    queryKey: queryKeys.cards.todayDue(),
    queryFn: () => cardService.getTodayDueCards(limit),
  });
}

export function useCreateCard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateCardRequest) => cardService.createCard(data),
    onSuccess: (response, variables) => {
      // Auto-add the returned card to the list cache — instant UI update,
      // no waiting for a list refetch.
      queryClient.setQueryData<Flashcard[]>(
        queryKeys.cards.byDeck(variables.deckId),
        (old) => [...(old ?? []), response.card],
      );
      // Background refetch to stay in sync with server ordering/data
      queryClient.invalidateQueries({
        queryKey: queryKeys.cards.byDeck(variables.deckId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.decks.detail(variables.deckId),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.decks.list() });
      // New cards are due immediately → invalidate the due queue too
      queryClient.invalidateQueries({
        queryKey: queryKeys.cards.due(variables.deckId),
      });
    },
  });
}

export function useBulkCreateCards() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      deckId,
      cards,
    }: {
      deckId: number;
      cards: Array<Omit<CreateCardRequest, "deckId">>;
    }) => cardService.bulkCreateCards(deckId, cards),
    onSuccess: (response, variables) => {
      if (response.cards?.length) {
        queryClient.setQueryData<Flashcard[]>(
          queryKeys.cards.byDeck(variables.deckId),
          (old) => [...response.cards, ...(old ?? [])],
        );
      }
      queryClient.invalidateQueries({
        queryKey: queryKeys.cards.byDeck(variables.deckId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.cards.due(variables.deckId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.cards.todayDue(),
      });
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
    mutationFn: ({ id, data }: { id: number; data: UpdateCardRequest }) =>
      cardService.updateCard(id, data),
    onSuccess: (response, variables) => {
      // Patch every cards cache in place using the server-returned card
      const updated: Flashcard | undefined = response?.card;
      if (updated) {
        queryClient.setQueriesData<Flashcard[]>(
          { queryKey: queryKeys.cards.all },
          (old) =>
            (old ?? []).map((c) => (String(c.id) === String(updated.id) ? updated : c)),
        );
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.cards.all });
    },
  });
}

export function useDeleteCard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => cardService.deleteCard(id),
    onMutate: async (id) => {
      // Remove from all card caches immediately — snappy delete
      await queryClient.cancelQueries({ queryKey: queryKeys.cards.all });
      const snapshots = queryClient.getQueriesData<Flashcard[]>({
        queryKey: queryKeys.cards.all,
      });
      for (const [key, cards] of snapshots) {
        queryClient.setQueryData<Flashcard[]>(
          key,
          (cards ?? []).filter((c) => String(c.id) !== String(id)),
        );
      }
      return { snapshots };
    },
    onError: (_err, _id, context) => {
      // Roll back on failure
      for (const [key, cards] of context?.snapshots ?? []) {
        queryClient.setQueryData(key, cards);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.cards.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.decks.all });
    },
  });
}

export function useReviewCard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      rating,
      responseTimeMs,
    }: {
      id: number;
      rating: ReviewRating;
      responseTimeMs?: number;
    }) => cardService.reviewCard(id, rating, responseTimeMs),
    onSuccess: () => {
      // next_review and daily stats changed — refresh caches in the background
      queryClient.invalidateQueries({ queryKey: queryKeys.cards.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.decks.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.stats.all });
    },
  });
}
