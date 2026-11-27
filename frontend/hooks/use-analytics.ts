import { useQuery } from "@tanstack/react-query";
import { analyticsService } from "@/services/analytics.service";
import { queryKeys } from "@/lib/query-keys";

export function useAnalyticsOverview() {
  return useQuery({
    queryKey: queryKeys.analytics.overview(),
    queryFn: () => analyticsService.getOverview(),
    staleTime: 1000 * 60,
  });
}
