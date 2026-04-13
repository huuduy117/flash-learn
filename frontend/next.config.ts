import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,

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