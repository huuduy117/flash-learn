export interface PublicUser {
  id: number;
  name: string;
  email: string;
  avatar: string | null;
  streak: number;
  emailVerified: boolean;
  role: string;
  hasPassword: boolean;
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
});
