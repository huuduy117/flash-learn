'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useTheme } from 'next-themes'
import { toast } from 'sonner'
import { Loader2, Upload, Camera, CheckCircle2, ShieldAlert, LogOut, Download } from 'lucide-react'

import { AppSidebar } from '@/components/app-sidebar'
import { EmailVerificationBanner } from '@/components/email-verification-banner'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { useAuth } from '@/context/auth-context'
import authService from '@/services/auth.service'
import { userService } from '@/services/user.service'
import {
  useUserProfile,
  useUpdateProfile,
  useUpdatePreferences,
  useUploadAvatar,
  useDeleteAccount,
} from '@/hooks/use-user'

const PREFS_STORAGE_KEY = 'flashlearn:prefs'

export default function SettingsPage() {
  const router = useRouter()
  const { user, isAuthenticated, isInitializing, logout, refreshProfile } = useAuth()
  const { resolvedTheme, setTheme } = useTheme()

  // Profile form state
  const [name, setName] = useState('')
  const [nameError, setNameError] = useState('')
  const [mounted, setMounted] = useState(false)

  // Local preference state
  const [notifications, setNotifications] = useState(true)
  const [dailyGoal, setDailyGoal] = useState(20)
  const [emailRemindersEnabled, setEmailRemindersEnabled] = useState(false)
  const [reminderHour, setReminderHour] = useState(19)
  const [timezone, setTimezone] = useState('UTC')
  const [isExporting, setIsExporting] = useState(false)

  // Security form state
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false)
  const [isRevokingSessions, setIsRevokingSessions] = useState(false)
  const [isResendingVerify, setIsResendingVerify] = useState(false)

  useEffect(() => {
    setMounted(true)
    try {
      const raw = localStorage.getItem(PREFS_STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (typeof parsed.notifications === 'boolean') {
          setNotifications(parsed.notifications)
        }
      }
    } catch {
      // Ignore malformed localStorage preferences
    }
  }, [])

  const updatePreference = (key: 'notifications', value: boolean) => {
    setNotifications(value)
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify({ notifications: value }))
    } catch {
      // Ignore storage write failure
    }
  }

  useEffect(() => {
    if (!isInitializing && !isAuthenticated) {
      router.push('/login')
    }
  }, [isAuthenticated, isInitializing, router])

  const { data: profile, isLoading: profileLoading } = useUserProfile()

  useEffect(() => {
    if (profile) {
      setName(profile.name || '')
      setDailyGoal(profile.dailyGoal ?? 20)
      setEmailRemindersEnabled(Boolean(profile.emailRemindersEnabled))
      setReminderHour(profile.reminderHour ?? 19)
      setTimezone(profile.timezone || 'UTC')
    } else if (user) {
      setName(user.name || '')
    }
  }, [profile, user])

  const updateProfileMutation = useUpdateProfile()
  const updatePreferencesMutation = useUpdatePreferences()
  const uploadAvatarMutation = useUploadAvatar()
  const deleteAccountMutation = useDeleteAccount()

  const fileInputRef = useRef<HTMLInputElement>(null)

  const displayName = profile?.name || user?.name || ''
  const displayEmail = profile?.email || user?.email || ''
  const avatarUrl = profile?.avatar || user?.avatar || undefined
  const emailVerified = profile?.emailVerified ?? user?.emailVerified ?? false
  const hasPassword = profile?.hasPassword ?? user?.hasPassword ?? true

  const initials = useMemo(
    () =>
      (displayName || 'U')
        .split(' ')
        .map((n) => n[0] || '')
        .join('')
        .toUpperCase()
        .slice(0, 2),
    [displayName]
  )

  const handleSave = async () => {
    const trimmed = name.trim()
    if (!trimmed) {
      setNameError('Name cannot be empty')
      return
    }
    setNameError('')

    updateProfileMutation.mutate(
      { name: trimmed },
      {
        onSuccess: () => toast.success('Profile updated'),
        onError: (err) => toast.error(err.message || 'Failed to update profile'),
      }
    )
  }

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be smaller than 5 MB')
      return
    }

    uploadAvatarMutation.mutate(file, {
      onSuccess: () => toast.success('Avatar updated'),
      onError: (err) => toast.error(err.message || 'Failed to upload avatar'),
    })

    e.target.value = ''
  }

  const handleResendVerification = async () => {
    setIsResendingVerify(true)
    try {
      const result = await authService.resendVerification()
      if (result.alreadyVerified) {
        await refreshProfile()
        toast.success('Email is already verified')
      } else {
        toast.success('Verification email sent. Check your inbox.')
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Failed to send verification email')
    } finally {
      setIsResendingVerify(false)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newPassword.length < 8) {
      toast.error('New password must be at least 8 characters')
      return
    }
    if (newPassword !== confirmNewPassword) {
      toast.error('New passwords do not match')
      return
    }
    if (hasPassword && !currentPassword) {
      toast.error('Enter your current password')
      return
    }

    setIsUpdatingPassword(true)
    try {
      const res = await authService.changePassword(
        newPassword,
        hasPassword ? currentPassword : undefined
      )
      setCurrentPassword('')
      setNewPassword('')
      setConfirmNewPassword('')
      await refreshProfile()
      toast.success(res.message || 'Password updated')
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Failed to update password')
    } finally {
      setIsUpdatingPassword(false)
    }
  }

  const handleRevokeAllSessions = async () => {
    setIsRevokingSessions(true)
    try {
      await authService.revokeAllSessions()
      await logout()
      toast.success('Signed out from all devices')
      router.replace('/login')
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Failed to sign out devices')
    } finally {
      setIsRevokingSessions(false)
    }
  }

  const handleDeleteAccount = async () => {
    try {
      await deleteAccountMutation.mutateAsync()
      await logout()
      toast.success('Account deleted')
      router.replace('/login')
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete account')
    }
  }

  const handleSaveStudyPreferences = async () => {
    try {
      await updatePreferencesMutation.mutateAsync({
        dailyGoal,
        emailRemindersEnabled,
        reminderHour,
        timezone: timezone.trim() || 'UTC',
      })
      toast.success('Study goal & reminder preferences saved')
    } catch (err: any) {
      toast.error(err.message || 'Failed to save preferences')
    }
  }

  const handleExportAccount = async () => {
    setIsExporting(true)
    try {
      await userService.downloadAccountExport()
      toast.success('Account export downloaded')
    } catch (err: any) {
      toast.error(err.message || 'Failed to export data')
    } finally {
      setIsExporting(false)
    }
  }

  const isSaving = updateProfileMutation.isPending
  const isUploading = uploadAvatarMutation.isPending
  const isDeleting = deleteAccountMutation.isPending

  const ProfileSkeleton = () => (
    <div className="mb-6 flex items-center gap-4">
      <Skeleton className="h-16 w-16 rounded-full" />
      <Skeleton className="h-9 w-32 rounded-lg" />
    </div>
  )

  return (
    <div className="min-h-screen bg-background">
      <AppSidebar />

      <main className="md:ml-60 p-6 md:p-8">
        <div className="mx-auto max-w-2xl">
          <EmailVerificationBanner />

          <div className="mb-8 border-b border-border pb-6">
            <h1 className="text-[28px] font-medium leading-[1.15] text-foreground">
              Settings
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Manage your account, security, and study preferences
            </p>
          </div>

          <div className="space-y-6">
            {/* Profile Section */}
            <Card className="border-border shadow-none">
              <CardHeader>
                <CardTitle className="text-lg font-medium">Profile</CardTitle>
                <CardDescription>Update your personal information</CardDescription>
              </CardHeader>
              <CardContent>
                {profileLoading ? (
                  <ProfileSkeleton />
                ) : (
                  <div className="mb-6 flex items-center gap-4">
                    <div className="group relative">
                      <Avatar className="h-16 w-16">
                        <AvatarImage src={avatarUrl} alt={displayName} />
                        <AvatarFallback className="bg-primary text-lg text-primary-foreground">
                          {isUploading ? (
                            <Loader2 className="h-5 w-5 animate-spin" strokeWidth={1.5} />
                          ) : (
                            initials
                          )}
                        </AvatarFallback>
                      </Avatar>
                      {!isUploading && (
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="absolute inset-0 flex cursor-pointer items-center justify-center rounded-full bg-black/50 opacity-0 transition-opacity group-hover:opacity-100"
                          aria-label="Change avatar"
                        >
                          <Camera className="h-5 w-5 text-white" strokeWidth={1.5} />
                        </button>
                      )}
                    </div>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="hidden"
                      onChange={handleAvatarChange}
                      aria-label="Upload avatar image"
                    />

                    <Button
                      variant="outline"
                      className="h-9 rounded-lg text-sm"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploading}
                      id="change-avatar-btn"
                    >
                      {isUploading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" strokeWidth={1.5} />
                          Uploading…
                        </>
                      ) : (
                        <>
                          <Upload className="mr-2 h-4 w-4" strokeWidth={1.5} />
                          Change avatar
                        </>
                      )}
                    </Button>
                  </div>
                )}

                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="name">Name</FieldLabel>
                    {profileLoading ? (
                      <Skeleton className="h-10 w-full rounded-lg" />
                    ) : (
                      <>
                        <Input
                          id="name"
                          value={name}
                          onChange={(e) => {
                            setName(e.target.value)
                            if (nameError) setNameError('')
                          }}
                          disabled={isSaving}
                          placeholder="Your display name"
                          aria-invalid={!!nameError}
                          aria-describedby={nameError ? 'name-error' : undefined}
                        />
                        {nameError && (
                          <p id="name-error" className="mt-1 text-sm text-destructive">
                            {nameError}
                          </p>
                        )}
                      </>
                    )}
                  </Field>

                  <Field>
                    <div className="flex items-center justify-between">
                      <FieldLabel htmlFor="email">Email</FieldLabel>
                      {emailVerified ? (
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <CheckCircle2 className="h-3.5 w-3.5 text-primary" strokeWidth={1.5} />
                          Verified
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={handleResendVerification}
                          disabled={isResendingVerify}
                          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline disabled:opacity-50"
                        >
                          <ShieldAlert className="h-3.5 w-3.5" strokeWidth={1.5} />
                          {isResendingVerify ? 'Sending…' : 'Unverified — resend email'}
                        </button>
                      )}
                    </div>
                    {profileLoading ? (
                      <Skeleton className="h-10 w-full rounded-lg" />
                    ) : (
                      <Input
                        id="email"
                        type="email"
                        value={displayEmail}
                        readOnly
                        disabled
                        className="cursor-not-allowed opacity-60"
                        aria-describedby="email-hint"
                      />
                    )}
                    <p id="email-hint" className="mt-1 text-xs text-muted-foreground">
                      Email cannot be changed.
                    </p>
                  </Field>
                </FieldGroup>

                <Button
                  className="mt-4 h-9 rounded-lg text-sm font-medium"
                  onClick={handleSave}
                  disabled={isSaving || profileLoading}
                  id="save-profile-btn"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" strokeWidth={1.5} />
                      Saving…
                    </>
                  ) : (
                    'Save changes'
                  )}
                </Button>
              </CardContent>
            </Card>

            {/* Security Section */}
            <Card className="border-border shadow-none">
              <CardHeader>
                <CardTitle className="text-lg font-medium">Security</CardTitle>
                <CardDescription>
                  {hasPassword
                    ? 'Update your password and manage active sessions'
                    : 'Set a local password so you can also sign in with email'}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <form onSubmit={handleChangePassword} className="space-y-4">
                  {hasPassword && (
                    <Field>
                      <FieldLabel htmlFor="current-password">Current password</FieldLabel>
                      <Input
                        id="current-password"
                        type="password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        autoComplete="current-password"
                        placeholder="Enter current password"
                      />
                    </Field>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor="new-password">New password</FieldLabel>
                      <Input
                        id="new-password"
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        autoComplete="new-password"
                        placeholder="At least 8 characters"
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="confirm-new-password">Confirm new password</FieldLabel>
                      <Input
                        id="confirm-new-password"
                        type="password"
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        autoComplete="new-password"
                        placeholder="Repeat new password"
                      />
                    </Field>
                  </div>

                  <Button
                    type="submit"
                    variant="outline"
                    className="h-9 rounded-lg text-sm"
                    disabled={
                      isUpdatingPassword ||
                      newPassword.length < 8 ||
                      newPassword !== confirmNewPassword ||
                      (hasPassword && !currentPassword)
                    }
                  >
                    {isUpdatingPassword
                      ? 'Updating…'
                      : hasPassword
                        ? 'Update password'
                        : 'Set password'}
                  </Button>
                </form>

                <Separator />

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      Active sessions
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Revoke refresh tokens on every browser and device signed in to this account.
                    </p>
                  </div>

                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        variant="outline"
                        className="h-9 shrink-0 rounded-lg text-sm"
                        disabled={isRevokingSessions}
                      >
                        <LogOut className="mr-2 h-4 w-4" strokeWidth={1.5} />
                        {isRevokingSessions ? 'Signing out…' : 'Sign out all devices'}
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Sign out of all devices?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This immediately revokes all active sessions including this browser. You will need to sign in again.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={handleRevokeAllSessions}>
                          Sign out everywhere
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </CardContent>
            </Card>

            {/* Study Goal & Email Reminders Section */}
            <Card className="border-border shadow-none">
              <CardHeader>
                <CardTitle className="text-lg font-medium">Study Goal &amp; Reminders</CardTitle>
                <CardDescription>
                  Set your daily card target and automated due-queue reminder schedule
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="daily-goal">Daily review goal (cards)</FieldLabel>
                    <Input
                      id="daily-goal"
                      type="number"
                      min={1}
                      max={500}
                      value={dailyGoal}
                      onChange={(e) => setDailyGoal(Math.max(1, Math.min(500, Number(e.target.value) || 20)))}
                    />
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="reminder-hour">Preferred reminder hour</FieldLabel>
                    <select
                      id="reminder-hour"
                      value={reminderHour}
                      onChange={(e) => setReminderHour(Number(e.target.value))}
                      className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                    >
                      {Array.from({ length: 24 }, (_, h) => (
                        <option key={h} value={h}>
                          {String(h).padStart(2, '0')}:00
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>

                <Field>
                  <div className="flex items-center justify-between">
                    <FieldLabel htmlFor="timezone">Timezone (IANA)</FieldLabel>
                    <button
                      type="button"
                      onClick={() => {
                        const detected = Intl.DateTimeFormat().resolvedOptions().timeZone
                        if (detected) setTimezone(detected)
                      }}
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      Use browser timezone
                    </button>
                  </div>
                  <Input
                    id="timezone"
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    placeholder="Asia/Ho_Chi_Minh"
                  />
                </Field>

                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="email-reminders-enabled" className="font-medium">
                      Daily email study reminders
                    </Label>
                    <p className="text-sm text-muted-foreground">
                      Receive an email digest when cards are due or your streak is at risk
                    </p>
                  </div>
                  <Switch
                    id="email-reminders-enabled"
                    checked={emailRemindersEnabled}
                    onCheckedChange={setEmailRemindersEnabled}
                  />
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="notifications" className="font-medium">
                      In-app notifications
                    </Label>
                    <p className="text-sm text-muted-foreground">
                      Show feedback toasts during reviews
                    </p>
                  </div>
                  <Switch
                    id="notifications"
                    checked={notifications}
                    onCheckedChange={(checked) => updatePreference('notifications', checked)}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Button
                    type="button"
                    onClick={handleSaveStudyPreferences}
                    disabled={updatePreferencesMutation.isPending || profileLoading}
                    className="h-9 rounded-lg text-sm font-medium"
                  >
                    {updatePreferencesMutation.isPending ? 'Saving…' : 'Save study preferences'}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleExportAccount}
                    disabled={isExporting}
                    className="h-9 rounded-lg text-sm"
                  >
                    <Download className="mr-2 h-4 w-4" strokeWidth={1.5} />
                    {isExporting ? 'Exporting…' : 'Export all data (JSON)'}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Appearance Section */}
            <Card className="border-border shadow-none">
              <CardHeader>
                <CardTitle className="text-lg font-medium">Appearance</CardTitle>
                <CardDescription>Customize how the workspace looks</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="dark-mode" className="font-medium">
                      Dark mode
                    </Label>
                    <p className="text-sm text-muted-foreground">
                      Use dark theme for the study workspace
                    </p>
                  </div>
                  <Switch
                    id="dark-mode"
                    checked={mounted && resolvedTheme === 'dark'}
                    onCheckedChange={(checked) => setTheme(checked ? 'dark' : 'light')}
                    disabled={!mounted}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Danger Zone */}
            <Card className="border-destructive/40 shadow-none">
              <CardHeader>
                <CardTitle className="text-lg font-medium text-destructive">Danger Zone</CardTitle>
                <CardDescription>Irreversible actions for your account</CardDescription>
              </CardHeader>
              <CardContent>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      variant="destructive"
                      className="h-9 rounded-lg text-sm"
                      id="delete-account-btn"
                      disabled={isDeleting}
                    >
                      {isDeleting ? 'Deleting…' : 'Delete account'}
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete your account?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This permanently deletes your account, all decks, flashcards, and study history. This action cannot be undone.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={handleDeleteAccount}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      >
                        Yes, delete account
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  )
}
