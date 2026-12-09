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

export async function shutdownAnalytics(): Promise<void> {
  await client?.shutdown();
}
