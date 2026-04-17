import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { deckService } from '@/services/deck.service'
import { queryKeys } from '@/lib/query-keys'

export function useDecks() {
  return useQuery({
    queryKey: queryKeys.decks.list(),
    queryFn: () => deckService.getDecks(),
  })
}

export function useDeleteDeck() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => deckService.deleteDeck(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.decks.list() })
    },
  })
}
