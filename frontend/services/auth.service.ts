import apiClient from "@/lib/api-client";

export interface AuthResponse {
  message: string;
  token: string;
  user: {
    id: number;
    name: string;
    email: string;
  };
}

export interface SignupRequest {
  name: string;
  email: string;
  password: string;
}

export interface SigninRequest {
  email: string;
  password: string;
}

export const authService = {
  buildTokenCookie(token: string) {
    const isHttps =
      typeof window !== "undefined" && window.location.protocol === "https:";
    const sameSite = isHttps ? "none" : "lax";
    return `token=${encodeURIComponent(token)}; path=/; max-age=${60 * 60 * 24 * 7}; samesite=${sameSite}${isHttps ? "; secure" : ""}`;
  },

  async signup(data: SignupRequest): Promise<AuthResponse> {
    const response = await apiClient.post<AuthResponse>("/api/auth/signup", data);
    return response.data;
  },

  async signin(data: SigninRequest): Promise<AuthResponse> {
    const response = await apiClient.post<AuthResponse>("/api/auth/signin", data);
    return response.data;
  },

  async getProfile() {
    const response = await apiClient.get("/api/auth/profile");
    return response.data;
  },

  logout() {
    if (typeof window !== "undefined") {
      document.cookie = "token=; path=/; max-age=0; samesite=lax";
      localStorage.removeItem("token");
      localStorage.removeItem("user");
    }
  },

  getToken() {
    if (typeof window !== "undefined") {
      return localStorage.getItem("token");
    }
    return null;
  },

  setToken(token: string) {
    if (typeof window !== "undefined") {
      localStorage.setItem("token", token);
      document.cookie = this.buildTokenCookie(token);
    }
  },

  getUser() {
    if (typeof window !== "undefined") {
      const user = localStorage.getItem("user");
      return user ? JSON.parse(user) : null;
    }
    return null;
  },

  setUser(user: any) {
    if (typeof window !== "undefined") {
      localStorage.setItem("user", JSON.stringify(user));
    }
  },

  isAuthenticated() {
    return this.getToken() !== null;
  },

  syncTokenCookie() {
    if (typeof window === "undefined") {
      return;
    }

    const token = this.getToken();
    if (!token) {
      document.cookie = "token=; path=/; max-age=0; samesite=lax";
      return;
    }

    document.cookie = this.buildTokenCookie(token);
  },
};
