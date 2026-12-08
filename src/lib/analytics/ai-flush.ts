import type { PostHogSpanProcessor } from "@posthog/ai/otel";

/**
 * Request-scoped runtimes can be frozen right after the response, so the AI
 * Observability spans are flushed with a short bounded wait. The processor is
 * registered on globalThis by ai-telemetry.ts (Node.js runtime only); where it
 * is absent (scripts, edge, PostHog disabled) this is a no-op. Never throws.
 */
export async function flushAiTelemetry(): Promise<void> {
  const processor = (globalThis as { posthogSpanProcessor?: PostHogSpanProcessor })
    .posthogSpanProcessor;
  if (!processor) return;
  try {
    await Promise.race([processor.forceFlush(), new Promise((resolve) => setTimeout(resolve, 2000))]);
  } catch {
    // Analytics must never break a user flow.
  }
}
