import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { deckService } from '@/services/deck.service'
import { queryKeys } from '@/lib/query-keys'
import type { Deck } from '@/lib/types'

export function useDecks() {
  return useQuery({
    queryKey: queryKeys.decks.list(),
    queryFn: () => deckService.getDecks(),
  })
}

export function useCreateDeck() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: { name: string; topic?: string; description?: string; color?: string }) =>
      deckService.createDeck(data),
    onSuccess: () => {
      // Refetch the list in the background so the new deck shows right away
      queryClient.invalidateQueries({ queryKey: queryKeys.decks.all })
    },
  })
}

export function useDeleteDeck() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => deckService.deleteDeck(id),
    onMutate: async (id) => {
      // Remove the deck from cache immediately — snappy delete
      await queryClient.cancelQueries({ queryKey: queryKeys.decks.list() })
      const previous = queryClient.getQueryData<Deck>(queryKeys.decks.list())
      queryClient.setQueryData<Deck[]>(
        queryKeys.decks.list(),
        (old) => (old ?? []).filter((d) => d.id !== String(id)),
      )
      return { previous }
    },
    onError: (_err, _id, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKeys.decks.list(), context.previous)
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.decks.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.stats.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.cards.all })
    },
  })
}
