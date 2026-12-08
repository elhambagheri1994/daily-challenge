import { PostHog } from "posthog-node";

import { config } from "@/lib/env";

/**
 * Server-side PostHog. Fire-and-forget: capture() never throws and callers
 * should wrap it in next/server `after()` so it never blocks a response.
 * Payloads must never contain answer text, emails, or display names.
 */

let client: PostHog | null = null;

function getClient(): PostHog | null {
  if (!config.NEXT_PUBLIC_POSTHOG_KEY || !config.NEXT_PUBLIC_POSTHOG_ENABLED) {
    return null;
  }
  client ??= new PostHog(config.NEXT_PUBLIC_POSTHOG_KEY, {
    host: config.NEXT_PUBLIC_POSTHOG_HOST,
    // Request-scoped: send each event right away and never stall on a PostHog outage.
    flushAt: 1,
    flushInterval: 0,
    requestTimeout: 3000,
    fetchRetryCount: 0,
    // Uncaught exceptions and unhandled rejections; the edge runtime cannot register process listeners.
    enableExceptionAutocapture: process.env.NEXT_RUNTIME === "nodejs",
  });
  return client;
}

export function capture(input: {
  event: string;
  distinctId: string;
  properties?: Record<string, unknown>;
}): void {
  const c = getClient();
  if (!c) return;
  try {
    c.capture(input);
  } catch {
    // Analytics must never break a user flow.
  }
}

/**
 * Reports an error Next.js caught on the server (called from instrumentation.ts
 * onRequestError). Never throws and keeps the wait short.
 */
export async function captureServerException(
  error: unknown,
  properties?: Record<string, unknown>,
): Promise<void> {
  const c = getClient();
  if (!c) return;
  try {
    await Promise.race([
      c.captureExceptionImmediate(error, { properties }),
      new Promise((resolve) => setTimeout(resolve, 2000)),
    ]);
  } catch {
    // Analytics must never break a user flow.
  }
}

export async function shutdownAnalytics(): Promise<void> {
  await client?.shutdown();
}
