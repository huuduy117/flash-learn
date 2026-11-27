import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { userService, UpdateProfileRequest } from '@/services/user.service'
import { queryKeys } from '@/lib/query-keys'
import { useAuth } from '@/context/auth-context'
import type {
  OnboardingCompleteInput,
  UpdatePreferencesInput,
} from '@/lib/shared/schemas'

/** Fetch full user profile from the API (from the httpOnly cookie session) */
export function useUserProfile() {
  return useQuery({
    queryKey: queryKeys.user.me(),
    queryFn: () => userService.getMe(),
    staleTime: 1000 * 60 * 5, // 5 min
    retry: 1,
  })
}

/** Update display name — syncs to DB, React Query cache and AuthContext */
export function useUpdateProfile() {
  const queryClient = useQueryClient()
  const { updateUser } = useAuth()

  return useMutation({
    mutationFn: (data: UpdateProfileRequest) => userService.updateMe(data),
    onSuccess: (updatedUser) => {
      queryClient.setQueryData(queryKeys.user.me(), updatedUser)
      updateUser({ name: updatedUser.name, avatar: updatedUser.avatar })
    },
  })
}

/** Update daily study goal & email reminder settings */
export function useUpdatePreferences() {
  const queryClient = useQueryClient()
  const { updateUser } = useAuth()

  return useMutation({
    mutationFn: (data: UpdatePreferencesInput) => userService.updatePreferences(data),
    onSuccess: (updatedUser) => {
      queryClient.setQueryData(queryKeys.user.me(), updatedUser)
      queryClient.invalidateQueries({ queryKey: queryKeys.stats.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.analytics.all })
      updateUser({
        dailyGoal: updatedUser.dailyGoal,
        emailRemindersEnabled: updatedUser.emailRemindersEnabled,
        reminderHour: updatedUser.reminderHour,
        timezone: updatedUser.timezone,
      })
    },
  })
}

/** Complete onboarding & create optional starter deck */
export function useCompleteOnboarding() {
  const queryClient = useQueryClient()
  const { updateUser } = useAuth()

  return useMutation({
    mutationFn: (data: OnboardingCompleteInput) => userService.completeOnboarding(data),
    onSuccess: (result) => {
      queryClient.setQueryData(queryKeys.user.me(), result.user)
      queryClient.invalidateQueries({ queryKey: queryKeys.decks.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.stats.all })
      updateUser({
        onboardingCompleted: result.user.onboardingCompleted,
        dailyGoal: result.user.dailyGoal,
      })
    },
  })
}

/** Upload a new avatar — syncs URL to DB, React Query cache and AuthContext */
export function useUploadAvatar() {
  const queryClient = useQueryClient()
  const { updateUser } = useAuth()

  return useMutation({
    mutationFn: (file: File) => userService.uploadAvatar(file),
    onSuccess: (updatedUser) => {
      queryClient.setQueryData(queryKeys.user.me(), updatedUser)
      updateUser({ avatar: updatedUser.avatar })
    },
  })
}

/** Delete current user account and clear local query cache */
export function useDeleteAccount() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => userService.deleteMe(),
    onSuccess: () => {
      queryClient.clear()
    },
  })
}
