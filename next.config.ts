import type { NextConfig } from "next";

// Proxy PostHog through our own domain to avoid ad blockers; follows the region
// in NEXT_PUBLIC_POSTHOG_HOST (us.i.posthog.com or eu.i.posthog.com).
const posthogApiHost = new URL(
  process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com"
).hostname;
const posthogAssetHost = posthogApiHost.replace(
  ".i.posthog.com",
  "-assets.i.posthog.com"
);

const nextConfig: NextConfig = {
  /* config options here */
  async rewrites() {
    return [
      {
        source: "/ingest/static/:path*",
        destination: `https://${posthogAssetHost}/static/:path*`,
      },
      {
        source: "/ingest/array/:path*",
        destination: `https://${posthogAssetHost}/array/:path*`,
      },
      {
        source: "/ingest/:path*",
        destination: `https://${posthogApiHost}/:path*`,
      },
    ];
  },
  // Required to support PostHog trailing slash API requests
  skipTrailingSlashRedirect: true,
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    // Pin the workspace root so lockfile discovery never walks above this
    // directory (e.g. a stray pnpm-lock.yaml in the home directory).
    root: import.meta.dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
