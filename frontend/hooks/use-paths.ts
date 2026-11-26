import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { aiService } from "@/services/ai.service";
import { queryKeys } from "@/lib/query-keys";
import type { GeneratedLearningPath } from "@/lib/types";

export function useLearningPaths(enabled = true) {
  return useQuery({
    queryKey: queryKeys.paths.list(),
    queryFn: () => aiService.getLearningPaths(),
    enabled,
  });
}

export function useApplyLearningPath() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (path: GeneratedLearningPath) =>
      aiService.applyLearningPath(path),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.paths.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.decks.all });
    },
  });
}

export function useDeleteLearningPath() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => aiService.deleteLearningPath(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.paths.all });
    },
  });
}
