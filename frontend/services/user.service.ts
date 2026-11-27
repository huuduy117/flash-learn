import apiClient from "@/lib/api-client";
import { getErrorMessage } from "@/lib/error-handler";
import { User } from "@/context/auth-context";
import type {
  OnboardingCompleteInput,
  UpdatePreferencesInput,
} from "@/lib/shared/schemas";

export interface UpdateProfileRequest {
  name: string;
}

export interface CompleteOnboardingResponse {
  message: string;
  user: User;
  deckId: number | null;
  cardCount?: number;
  source?: string;
}

export const userService = {
  /** GET /api/users/me — returns the full user profile from the DB */
  async getMe(): Promise<User> {
    try {
      const response = await apiClient.get<{ user: User }>("/api/users/me");
      return response.data.user;
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },

  /** PUT /api/users/me — update display name */
  async updateMe(data: UpdateProfileRequest): Promise<User> {
    try {
      if (!data.name || data.name.trim().length === 0) {
        throw new Error("Name cannot be empty");
      }
      const response = await apiClient.put<{ user: User }>("/api/users/me", {
        name: data.name.trim(),
      });
      return response.data.user;
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },

  /** PUT /api/users/preferences — update daily goal & reminder settings */
  async updatePreferences(data: UpdatePreferencesInput): Promise<User> {
    try {
      const response = await apiClient.put<{ user: User }>(
        "/api/users/preferences",
        data,
      );
      return response.data.user;
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },

  /** POST /api/users/onboarding — save goal & optionally create starter deck */
  async completeOnboarding(
    data: OnboardingCompleteInput,
  ): Promise<CompleteOnboardingResponse> {
    try {
      const response = await apiClient.post<CompleteOnboardingResponse>(
        "/api/users/onboarding",
        data,
      );
      return response.data;
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },

  /** Returns full account export URL (downloads with httpOnly session cookie). */
  getAccountExportUrl(): string {
    const base = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/$/, "");
    return `${base}/api/users/me/export`;
  },

  /** Downloads full account JSON export with automatic session refresh if needed. */
  async downloadAccountExport(): Promise<void> {
    try {
      const response = await apiClient.get<Blob>("/api/users/me/export", {
        responseType: "blob",
      });
      const blobUrl = URL.createObjectURL(response.data);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = "flashlearn-export.json";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(blobUrl);
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },

  /** POST /api/users/avatar — multipart upload, returns updated user */
  async uploadAvatar(file: File): Promise<User> {
    try {
      const formData = new FormData();
      formData.append("avatar", file);

      const response = await apiClient.post<{ user: User }>(
        "/api/users/avatar",
        formData,
        {
          headers: { "Content-Type": "multipart/form-data" },
        },
      );
      return response.data.user;
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },

  /** DELETE /api/users/me — permanently delete the authenticated user account */
  async deleteMe(): Promise<void> {
    try {
      await apiClient.delete("/api/users/me");
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },
};
