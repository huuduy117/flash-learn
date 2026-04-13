import axios, { AxiosInstance } from "axios";

/**
 * Centralized API client.
 *
 * IMPORTANT:
 * - NEXT_PUBLIC_API_URL must be the backend base URL WITHOUT /api
 *   Example:
 *     https://project-x-te8o.onrender.com
 */

const API_BASE = process.env.NEXT_PUBLIC_API_URL;

// Debug (safe for production)
if (!API_BASE) {
  console.warn("[api-client] Missing NEXT_PUBLIC_API_URL");
}

if (API_BASE?.includes("localhost")) {
  console.warn("[api-client] Using localhost API (dev mode)");
}

console.log("[api-client] API_BASE:", API_BASE);

// Create axios instance
export const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE,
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
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.href = "/login";
    }

    return Promise.reject(error);
  }
);

export default apiClient;