export interface PublicUser {
  id: number;
  name: string;
  email: string;
  avatar: string | null;
  streak: number;
  emailVerified: boolean;
  role: string;
  hasPassword: boolean;
  onboardingCompleted: boolean;
  dailyGoal: number;
  streakFreezes: number;
  lastFreezeUsedAt: string | null;
  emailRemindersEnabled: boolean;
  reminderHour: number;
  timezone: string;
}

export const toPublicUser = (user: any): PublicUser => ({
  id: user.id,
  name: user.name || user.email.split("@")[0],
  email: user.email,
  avatar: user.avatar ?? null,
  streak: user.streak ?? 0,
  emailVerified: Boolean(user.email_verified_at),
  role: user.role ?? "user",
  hasPassword:
    typeof user.has_password === "boolean"
      ? user.has_password
      : Boolean(user.password_hash),
  onboardingCompleted: Boolean(user.onboarding_completed_at),
  dailyGoal: Number(user.daily_goal ?? 20),
  streakFreezes: Number(user.streak_freezes ?? 1),
  lastFreezeUsedAt: user.last_freeze_used_at
    ? String(user.last_freeze_used_at).slice(0, 10)
    : null,
  emailRemindersEnabled: Boolean(user.email_reminders_enabled),
  reminderHour: Number(user.reminder_hour ?? 19),
  timezone: user.timezone || "UTC",
});
