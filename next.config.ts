import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep pg external to the server bundle.
  serverExternalPackages: ["pg"],
};

export default nextConfig;
