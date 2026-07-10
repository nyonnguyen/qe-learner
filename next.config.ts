import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Docker multi-stage build (Dockerfile) copie .next/standalone — §11 DESIGN.md
  output: "standalone",
};

export default nextConfig;
