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

export function useUpdateCard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) =>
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
      difficulty,
    }: {
      id: number;
      difficulty: "easy" | "medium" | "hard";
    }) => cardService.reviewCard(id, difficulty),
    onSuccess: () => {
      // next_review changed — refresh the due queues in the background
      queryClient.invalidateQueries({ queryKey: queryKeys.cards.all });
    },
  });
}
