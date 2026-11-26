import apiClient from "@/lib/api-client";
import { getErrorMessage } from "@/lib/error-handler";
import { User } from "@/context/auth-context";

export interface UpdateProfileRequest {
  name: string;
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
