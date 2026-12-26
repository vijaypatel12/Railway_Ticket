import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  /* the preview panel loads the dev server over 127.0.0.1; without this Next blocks
     its own dev client (hmr), which leaves the page unhydrated and unresponsive */
  allowedDevOrigins: ["127.0.0.1", "localhost"],
};

export default nextConfig;
