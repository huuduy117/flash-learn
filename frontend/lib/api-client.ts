import axios, {
  AxiosError,
  AxiosInstance,
  InternalAxiosRequestConfig,
} from "axios";

/**
 * Centralized API client.
 *
 * NEXT_PUBLIC_API_URL = backend origin WITHOUT /api
 *   e.g. https://project-x-te8o.onrender.com
 *
 * Auth is cookie-based (httpOnly), so every request sends credentials and no
 * JavaScript ever reads a token. When the 15-minute access token expires, a
 * single refresh call is made and the original request is replayed.
 */

const API_BASE = process.env.NEXT_PUBLIC_API_URL;
const API_URL = API_BASE;

export const SESSION_EXPIRED_EVENT = "flashlearn:session-expired";

const AUTH_ENDPOINTS_WITHOUT_RETRY = [
  "/api/auth/refresh",
  "/api/auth/signin",
  "/api/auth/signup",
  "/api/auth/logout",
  "/api/auth/forgot-password",
  "/api/auth/reset-password",
  "/api/auth/verify-email",
];

export const apiClient: AxiosInstance = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 30000, // handle Render cold start
});

type RetriableConfig = InternalAxiosRequestConfig & { _retry?: boolean };

let refreshPromise: Promise<void> | null = null;

/**
 * Single-flight refresh: N parallel 401s trigger exactly one refresh request.
 * Uses a bare axios call so it cannot recurse through this interceptor.
 */
const refreshSession = (): Promise<void> => {
  if (!refreshPromise) {
    refreshPromise = axios
      .post(`${API_URL}/api/auth/refresh`, null, { withCredentials: true })
      .then(() => undefined)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
};

export const notifySessionExpired = (): void => {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
};

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const status = error.response?.status;
    const config = error.config as RetriableConfig | undefined;
    const url = config?.url || "unknown";
    const method = config?.method?.toUpperCase();

    // 401 is part of the normal flow (anonymous profile probe, expired access
    // token) and is handled below; only surface unexpected failures.
    if (status !== 401) {
      console.error(
        `[api-client] Request failed: ${method} ${url} → ${status || "NETWORK_ERROR"}`,
        error.message,
      );
    }

    if (status === 401 && config && typeof window !== "undefined") {
      const isAuthEndpoint = AUTH_ENDPOINTS_WITHOUT_RETRY.some((endpoint) =>
        url.startsWith(endpoint),
      );

      if (!isAuthEndpoint && !config._retry) {
        config._retry = true;
        try {
          await refreshSession();
          return apiClient.request(config);
        } catch {
          notifySessionExpired();
          return Promise.reject(error);
        }
      }

      // Retried once already and still unauthorized -> session is gone.
      if (!isAuthEndpoint && config._retry) {
        notifySessionExpired();
      }
    }

    return Promise.reject(error);
  },
);

export default apiClient;
