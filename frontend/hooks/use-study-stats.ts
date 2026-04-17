import { useQuery } from '@tanstack/react-query'
import { sessionService } from '@/services/session.service'
import { queryKeys } from '@/lib/query-keys'

export function useStudyStats() {
  return useQuery({
    queryKey: queryKeys.stats.all,
    queryFn: () => sessionService.getStats(),
  })
}
