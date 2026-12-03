import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // The dashboard is client-rendered behind the auth check in <AppShell>, so its page segments are
    // intentionally not rendered on the server. Only validate instant navigation where a segment opts in
    // with `export const instant = ...` (otherwise every dashboard route shows a dev-overlay error).
    instantInsights: { validationLevel: "manual-warning" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
