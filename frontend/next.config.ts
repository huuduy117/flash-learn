import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  env: {
    // Fallback: ensures production builds always have the correct API URL
    // even if env var is not set in Vercel dashboard.
    // .env.local overrides this for local development.
    NEXT_PUBLIC_API_URL:
      process.env.NEXT_PUBLIC_API_URL ||
      "https://project-x-te8o.onrender.com",
  },
  experimental: {
    // This fixes the "Blocked cross-origin request" and WebSocket errors
    allowedDevOrigins: ["192.168.1.157:3001", "localhost:3001"],
    
    // Optional: This fixes the workspace root warning you saw earlier
    turbo: {
      root: "..",
    },
  },
};

export default nextConfig;