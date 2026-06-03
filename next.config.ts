import type { NextConfig } from "next";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  // Pin workspace root so builds work locally and on Vercel
  turbopack: {
    root: projectRoot,
  },
  images: {
    minimumCacheTTL: 0,
  },
};

export default nextConfig;
