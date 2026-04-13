import axios, { AxiosInstance } from "axios";

/**
 * Centralized API client.
 *
 * NEXT_PUBLIC_API_URL should be the full backend URL including /api, e.g.:
 *   "https://project-x-te8o.onrender.com/api"
 *
 * Ensure NEXT_PUBLIC_API_URL does not fallback to localhost in production.
 */

if (!process.env.NEXT_PUBLIC_API_URL) {
  throw new Error("Missing NEXT_PUBLIC_API_URL");
}

if (process.env.NEXT_PUBLIC_API_URL?.includes("localhost")) {
  throw new Error("Invalid API URL in production");
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL;

console.log("[api-client] API_BASE:", process.env.NEXT_PUBLIC_API_URL);

export const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 30000, // 30s timeout to handle Render cold starts
});

// Attach auth token to every request
apiClient.interceptors.request.use(
  (config) => {
    const token =
      typeof window !== "undefined" ? localStorage.getItem("token") : null;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// Global response error handler
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || "unknown";

    // Log every failed request for debugging
    console.error(
      `[api-client] Request failed: ${error.config?.method?.toUpperCase()} ${url} → ${status || "NETWORK_ERROR"}`,
      error.message,
    );

    if (status === 401) {
      // Token expired or invalid — clear auth state and redirect
      if (typeof window !== "undefined") {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        window.location.href = "/login";
      }
    }

    return Promise.reject(error);
  },
);

export default apiClient;
