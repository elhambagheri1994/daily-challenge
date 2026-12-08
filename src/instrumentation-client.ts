import posthog from "posthog-js";

// Client-side PostHog. Mirrors the server gate in lib/analytics/server.ts: it only
// runs when NEXT_PUBLIC_POSTHOG_ENABLED=true. A missing token is never replaced by
// an empty or placeholder key; the client is left uninitialized instead.
// (Reads process.env directly: lib/env.ts is server-only validation.)
const token = process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim();

if (process.env.NEXT_PUBLIC_POSTHOG_ENABLED === "true") {
  if (token) {
    posthog.init(token, {
      api_host: "/ingest",
      // The PostHog app for your region
      ui_host: process.env.NEXT_PUBLIC_POSTHOG_HOST?.includes("eu.")
        ? "https://eu.posthog.com"
        : "https://us.posthog.com",
      // Include the defaults option as required by PostHog
      defaults: "2026-08-30",
      // Enables capturing unhandled exceptions via Error Tracking
      capture_exceptions: true,
      // Adds X-POSTHOG-DISTINCT-ID / X-POSTHOG-SESSION-ID to same-origin requests (server
      // actions, route handlers) so server-side events link back to this browser session.
      tracing_headers: [window.location.hostname],
      debug: process.env.NODE_ENV === "development",
    });
  } else if (process.env.NODE_ENV === "development") {
    console.error(
      "NEXT_PUBLIC_POSTHOG_KEY variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_KEY is configured"
    );
  }
}
