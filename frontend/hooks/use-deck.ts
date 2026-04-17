import { useQuery } from '@tanstack/react-query'
import { deckService } from '@/services/deck.service'
import { queryKeys } from '@/lib/query-keys'

export function useDeck(deckId: number) {
  return useQuery({
    queryKey: queryKeys.decks.detail(deckId),
    queryFn: () => deckService.getDeck(deckId),
    enabled: !!deckId,
  })
}
