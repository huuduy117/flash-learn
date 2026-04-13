import axios, { AxiosInstance } from "axios";
import { authService } from "@/services/auth.service";

/**
 * Centralized API client.
 *
 * NEXT_PUBLIC_API_URL = backend origin WITHOUT /api
 *   e.g. https://project-x-te8o.onrender.com
 *
 * Service calls should include route prefixes explicitly (e.g. /auth/signin).
 */

const API_BASE = process.env.NEXT_PUBLIC_API_URL;
const API_URL = API_BASE;

// Debug logging (safe for production)
if (!API_BASE) {
  console.warn("[api-client] ⚠ NEXT_PUBLIC_API_URL is not set — API calls will fail");
}

if (API_BASE?.includes("/api")) {
  console.warn("[api-client] API URL should not include /api");
}

if (API_BASE?.includes("localhost")) {
  console.warn("[api-client] Using localhost API (dev mode)");
}

console.log("[api-client] API_BASE:", API_BASE);
console.log("[api-client] Full baseURL:", API_BASE ?? "MISSING");

// Create axios instance
export const apiClient: AxiosInstance = axios.create({
  baseURL: API_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 30000, // handle Render cold start
});

// Attach auth token
apiClient.interceptors.request.use(
  (config) => {
    if (typeof window !== "undefined") {
      const token = localStorage.getItem("token");
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// Global error handler
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const method = error.config?.method?.toUpperCase();
    const url = error.config?.url || "unknown";

    console.error(
      `[api-client] Request failed: ${method} ${url} → ${status || "NETWORK_ERROR"}`,
      error.message
    );

    // Auto logout if unauthorized
    if (status === 401 && typeof window !== "undefined") {
      authService.logout();
      window.location.href = "/login";
    }

    return Promise.reject(error);
  }
);

export default apiClient;