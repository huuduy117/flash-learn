import axios, { AxiosInstance } from "axios";

/**
 * Centralized API client.
 *
 * NEXT_PUBLIC_API_URL should be the backend origin WITHOUT a trailing path,
 * e.g. "https://project-x-te8o.onrender.com"
 *
 * All backend routes are mounted under /api, so we append it here once.
 */

const BASE_ORIGIN = process.env.NEXT_PUBLIC_API_URL;

if (!BASE_ORIGIN) {
  console.error(
    "[api-client] NEXT_PUBLIC_API_URL is not set! API calls will fail.",
  );
}

// Ensure baseURL always points to <origin>/api (strip trailing slash if any)
const API_BASE = `${(BASE_ORIGIN || "").replace(/\/+$/, "")}/api`;

// Temporary debug logging — remove after confirming production works
console.log("[api-client] API_BASE:", API_BASE);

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
