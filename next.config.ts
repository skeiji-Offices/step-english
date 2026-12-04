import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["msedge-tts"],
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;
