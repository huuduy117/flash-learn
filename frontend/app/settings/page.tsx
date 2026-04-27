'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Loader2, Upload, Camera } from 'lucide-react'

import { AppSidebar } from '@/components/app-sidebar'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/context/auth-context'
import { useUserProfile, useUpdateProfile, useUploadAvatar } from '@/hooks/use-user'

export default function SettingsPage() {
  const router = useRouter()
  const { user, isAuthenticated, isInitializing } = useAuth()

  // ─── Profile form state ──────────────────────────────────────────────────────
  const [name, setName] = useState('')
  const [nameError, setNameError] = useState('')

  // ─── UI-only preference state (no backend yet) ───────────────────────────────
  const [notifications, setNotifications] = useState(true)
  const [dailyReminder, setDailyReminder] = useState(true)
  const [darkMode, setDarkMode] = useState(false)

  // ─── Auth guard ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!isInitializing && !isAuthenticated) {
      router.push('/login')
    }
  }, [isAuthenticated, isInitializing, router])

  // ─── Fetch live profile from API ─────────────────────────────────────────────
  const {
    data: profile,
    isLoading: profileLoading,
  } = useUserProfile()

  // Seed local name state when profile loads (or when auth user loads as fallback)
  useEffect(() => {
    if (profile) {
      setName(profile.name || '')
    } else if (user) {
      setName(user.name || '')
    }
  }, [profile, user])

  // ─── Mutations ───────────────────────────────────────────────────────────────
  const updateProfileMutation = useUpdateProfile()
  const uploadAvatarMutation = useUploadAvatar()

  // ─── Avatar file input ref ────────────────────────────────────────────────────
  const fileInputRef = useRef<HTMLInputElement>(null)

  // ─── Derived values ──────────────────────────────────────────────────────────
  const displayName = profile?.name || user?.name || ''
  const displayEmail = profile?.email || user?.email || ''
  const avatarUrl = profile?.avatar || user?.avatar || undefined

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

  // ─── Handlers ────────────────────────────────────────────────────────────────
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
        onSuccess: () => toast.success('Profile updated!'),
        onError: (err) => toast.error(err.message || 'Failed to update profile'),
      }
    )
  }

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Client-side size guard (5 MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be smaller than 5 MB')
      return
    }

    uploadAvatarMutation.mutate(file, {
      onSuccess: () => toast.success('Avatar updated!'),
      onError: (err) => toast.error(err.message || 'Failed to upload avatar'),
    })

    // Reset so selecting the same file again triggers onChange
    e.target.value = ''
  }

  const isSaving = updateProfileMutation.isPending
  const isUploading = uploadAvatarMutation.isPending

  // ─── Profile card skeleton ────────────────────────────────────────────────────
  const ProfileSkeleton = () => (
    <div className="flex items-center gap-4 mb-6">
      <Skeleton className="h-16 w-16 rounded-full" />
      <Skeleton className="h-9 w-32 rounded-xl" />
    </div>
  )

  return (
    <div className="min-h-screen bg-background">
      <AppSidebar />

      <main className="md:ml-20 p-4 md:p-6 lg:p-8">
        <div className="max-w-2xl mx-auto">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-2xl font-bold text-foreground">Settings</h1>
            <p className="text-muted-foreground">
              Manage your account and preferences
            </p>
          </div>

          <div className="space-y-6">
            {/* ─── Profile Section ─────────────────────────────────────────── */}
            <Card>
              <CardHeader>
                <CardTitle>Profile</CardTitle>
                <CardDescription>Update your personal information</CardDescription>
              </CardHeader>
              <CardContent>
                {/* Avatar row */}
                {profileLoading ? (
                  <ProfileSkeleton />
                ) : (
                  <div className="flex items-center gap-4 mb-6">
                    {/* Avatar with upload overlay */}
                    <div className="relative group">
                      <Avatar className="h-16 w-16">
                        <AvatarImage src={avatarUrl} alt={displayName} />
                        <AvatarFallback className="bg-primary text-primary-foreground text-lg">
                          {isUploading ? (
                            <Loader2 className="h-5 w-5 animate-spin" />
                          ) : (
                            initials
                          )}
                        </AvatarFallback>
                      </Avatar>
                      {/* Camera overlay on hover */}
                      {!isUploading && (
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                          aria-label="Change avatar"
                        >
                          <Camera className="h-5 w-5 text-white" />
                        </button>
                      )}
                    </div>

                    {/* Hidden file input */}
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
                      className="rounded-xl"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploading}
                      id="change-avatar-btn"
                    >
                      {isUploading ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Uploading…
                        </>
                      ) : (
                        <>
                          <Upload className="h-4 w-4 mr-2" />
                          Change avatar
                        </>
                      )}
                    </Button>
                  </div>
                )}

                {/* Form fields */}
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
                          <p id="name-error" className="text-sm text-destructive mt-1">
                            {nameError}
                          </p>
                        )}
                      </>
                    )}
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="email">Email</FieldLabel>
                    {profileLoading ? (
                      <Skeleton className="h-10 w-full rounded-lg" />
                    ) : (
                      <Input
                        id="email"
                        type="email"
                        value={displayEmail}
                        readOnly
                        disabled
                        className="opacity-60 cursor-not-allowed"
                        aria-describedby="email-hint"
                      />
                    )}
                    <p id="email-hint" className="text-xs text-muted-foreground mt-1">
                      Email cannot be changed.
                    </p>
                  </Field>
                </FieldGroup>

                <Button
                  className="mt-4 rounded-xl"
                  onClick={handleSave}
                  disabled={isSaving || profileLoading}
                  id="save-profile-btn"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Saving…
                    </>
                  ) : (
                    'Save changes'
                  )}
                </Button>
              </CardContent>
            </Card>

            {/* ─── Notifications Section ───────────────────────────────────── */}
            <Card>
              <CardHeader>
                <CardTitle>Notifications</CardTitle>
                <CardDescription>Configure how you receive notifications</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="notifications" className="font-medium">
                      Push notifications
                    </Label>
                    <p className="text-sm text-muted-foreground">
                      Receive notifications about your progress
                    </p>
                  </div>
                  <Switch
                    id="notifications"
                    checked={notifications}
                    onCheckedChange={setNotifications}
                  />
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="reminder" className="font-medium">
                      Daily study reminder
                    </Label>
                    <p className="text-sm text-muted-foreground">
                      Get reminded to study every day
                    </p>
                  </div>
                  <Switch
                    id="reminder"
                    checked={dailyReminder}
                    onCheckedChange={setDailyReminder}
                  />
                </div>
              </CardContent>
            </Card>

            {/* ─── Appearance Section ──────────────────────────────────────── */}
            <Card>
              <CardHeader>
                <CardTitle>Appearance</CardTitle>
                <CardDescription>Customize how the app looks</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="dark-mode" className="font-medium">
                      Dark mode
                    </Label>
                    <p className="text-sm text-muted-foreground">
                      Use dark theme for the interface
                    </p>
                  </div>
                  <Switch
                    id="dark-mode"
                    checked={darkMode}
                    onCheckedChange={setDarkMode}
                  />
                </div>
              </CardContent>
            </Card>

            {/* ─── Danger Zone ─────────────────────────────────────────────── */}
            <Card className="border-destructive/50">
              <CardHeader>
                <CardTitle className="text-destructive">Danger Zone</CardTitle>
                <CardDescription>Irreversible actions for your account</CardDescription>
              </CardHeader>
              <CardContent>
                <Button variant="destructive" className="rounded-xl" id="delete-account-btn">
                  Delete account
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  )
}
