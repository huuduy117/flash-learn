import apiClient from "@/lib/api-client";
import type { SignupInput, SigninInput } from "@/lib/shared/schemas";

/**
 * Auth is cookie-based:
 *  - the API sets httpOnly `fl_access` (15 min) and `fl_refresh` (30 days)
 *  - the browser never sees a token, so there is nothing to steal via XSS
 */
export interface AuthUser {
  id: number;
  name: string;
  email: string;
  avatar?: string | null;
  streak?: number;
  emailVerified?: boolean;
  hasPassword?: boolean;
  role?: string;
  onboardingCompleted?: boolean;
  dailyGoal?: number;
  streakFreezes?: number;
  lastFreezeUsedAt?: string | null;
  emailRemindersEnabled?: boolean;
  reminderHour?: number;
  timezone?: string;
}

export interface AuthResponse {
  message: string;
  user: AuthUser;
}

export interface AuthProviders {
  google: boolean;
}

export type SignupRequest = SignupInput;
export type SigninRequest = SigninInput;

export const authService = {
  async getProviders(): Promise<AuthProviders> {
    try {
      const response = await apiClient.get<AuthProviders>(
        "/api/auth/providers",
      );
      return response.data;
    } catch {
      return { google: false };
    }
  },

  getGoogleOAuthUrl(nextPath = "/"): string {
    const base = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/$/, "");
    const safeNext =
      nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/";
    const query =
      safeNext && safeNext !== "/"
        ? `?next=${encodeURIComponent(safeNext)}`
        : "";
    return `${base}/api/auth/oauth/google${query}`;
  },

  async signup(data: SignupRequest): Promise<AuthResponse> {
    const response = await apiClient.post<AuthResponse>(
      "/api/auth/signup",
      data,
    );
    return response.data;
  },

  async signin(data: SigninRequest): Promise<AuthResponse> {
    const response = await apiClient.post<AuthResponse>(
      "/api/auth/signin",
      data,
    );
    return response.data;
  },

  async getProfile(): Promise<AuthUser> {
    const response = await apiClient.get<{ user: AuthUser }>(
      "/api/auth/profile",
    );
    return response.data.user;
  },

  async refresh(): Promise<AuthUser> {
    const response = await apiClient.post<{ user: AuthUser }>(
      "/api/auth/refresh",
    );
    return response.data.user;
  },

  async forgotPassword(email: string): Promise<{ message: string }> {
    const response = await apiClient.post<{ message: string }>(
      "/api/auth/forgot-password",
      { email },
    );
    return response.data;
  },

  async resetPassword(
    token: string,
    password: string,
  ): Promise<{ message: string }> {
    const response = await apiClient.post<{ message: string }>(
      "/api/auth/reset-password",
      { token, password },
    );
    return response.data;
  },

  async verifyEmail(token: string): Promise<{ message: string }> {
    const response = await apiClient.post<{ message: string }>(
      "/api/auth/verify-email",
      { token },
    );
    return response.data;
  },

  async resendVerification(): Promise<{
    message: string;
    alreadyVerified?: boolean;
  }> {
    const response = await apiClient.post<{
      message: string;
      alreadyVerified?: boolean;
    }>("/api/auth/resend-verification");
    return response.data;
  },

  async changePassword(
    newPassword: string,
    currentPassword?: string,
  ): Promise<{ message: string }> {
    const response = await apiClient.post<{ message: string }>(
      "/api/auth/change-password",
      {
        newPassword,
        ...(currentPassword ? { currentPassword } : {}),
      },
    );
    return response.data;
  },

  async revokeAllSessions(): Promise<{ message: string }> {
    const response = await apiClient.post<{ message: string }>(
      "/api/auth/revoke-all-sessions",
    );
    return response.data;
  },

  /** Revokes the refresh token server-side and clears both cookies. */
  async logout(): Promise<void> {
    try {
      await apiClient.post("/api/auth/logout");
    } catch {
      // Best effort: the client must be able to log out while offline.
    }
  },
};

export default authService;
