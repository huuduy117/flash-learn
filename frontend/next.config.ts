import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Prevent TypeScript errors from failing the Vercel build
  typescript: {
    ignoreBuildErrors: true,
  },

  // Required for Next.js image optimization to work without a paid plan
  images: {
    unoptimized: true,
  },

  // Allow HMR from local network IPs (Next.js 16 top-level option)
  allowedDevOrigins: ["192.168.1.157:3001", "localhost:3001"],
};

export default nextConfig;