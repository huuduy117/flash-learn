import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { userService, UpdateProfileRequest } from '@/services/user.service'
import { queryKeys } from '@/lib/query-keys'
import { useAuth } from '@/context/auth-context'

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
      // Sync React Query cache
      queryClient.setQueryData(queryKeys.user.me(), updatedUser)
      // Sync AuthContext (user lives in memory only)
      updateUser({ name: updatedUser.name, avatar: updatedUser.avatar })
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
