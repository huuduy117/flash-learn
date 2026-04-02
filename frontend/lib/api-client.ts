import axios, { AxiosInstance } from "axios";

const DEFAULT_API_URL = "http://localhost:3000/api";
let API_URL = process.env.NEXT_PUBLIC_API_URL || DEFAULT_API_URL;

if (API_URL.startsWith("/api")) {
  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "http://localhost:3000";
  API_URL = `${origin}${API_URL}`;
}

console.debug("apiClient baseURL:", API_URL);

export const apiClient: AxiosInstance = axios.create({
  baseURL: API_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Add token to requests
apiClient.interceptors.request.use(
  (config) => {
    const token =
      typeof window !== "undefined" ? localStorage.getItem("token") : null;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

// Handle response errors
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token expired or invalid, clear and redirect
      if (typeof window !== "undefined") {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        window.location.href = "/login";
      }
    }

    if (error.response?.status === 404 && error.config.url?.includes("/auth")) {
      console.error(
        "API 404 on auth route. Check backend (http://localhost:3000) is running and NEXT_PUBLIC_API_URL is correct.",
      );
    }

    return Promise.reject(error);
  },
);

export default apiClient;
