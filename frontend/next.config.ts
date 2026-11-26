import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // TypeScript errors must fail the build — a red build is cheaper than a
  // runtime error in production.
  typescript: {
    ignoreBuildErrors: false,
  },

  // Required for Next.js image optimization to work without a paid plan
  images: {
    unoptimized: true,
  },

  // Allow HMR from local network IPs (Next.js 16 top-level option)
  allowedDevOrigins: ["192.168.1.157:3001", "localhost:3001", "127.0.0.1:3001"],

  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
