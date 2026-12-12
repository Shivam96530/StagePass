import type { NextConfig } from "next";

// Fail the build and startup if a deployment forgot its signing key.
// The local .env is generated separately and never committed.
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error("JWT_SECRET must be configured with at least 32 random characters.");
}

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
