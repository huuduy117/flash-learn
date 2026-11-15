import apiClient from "@/lib/api-client";
import type { SignupInput, SigninInput } from "@/lib/shared/schemas";

/**
 * Auth is cookie-based:
 *  - the API sets httpOnly `fl_access` (15 min) and `fl_refresh` (30 days)
 *  - the browser never sees a token, so there is nothing to steal via XSS
 *  - localStorage is only used for nothing auth-related anymore
 */
export interface AuthUser {
  id: number;
  name: string;
  email: string;
  avatar?: string | null;
  streak?: number;
}

export interface AuthResponse {
  message: string;
  user: AuthUser;
}

export type SignupRequest = SignupInput;
export type SigninRequest = SigninInput;

export const authService = {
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
