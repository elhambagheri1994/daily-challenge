import { OpenTelemetry } from "@ai-sdk/otel";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { NodeSDK } from "@opentelemetry/sdk-node";
import { PostHogSpanProcessor } from "@posthog/ai/otel";
import { registerTelemetry } from "ai";

import { config } from "@/lib/env";

/**
 * PostHog AI Observability for the Vercel AI SDK (v7). Called once from
 * instrumentation.ts register() on the Node.js runtime. Every generateObject /
 * generateText call then emits OpenTelemetry spans that PostHog turns into
 * $ai_generation / $ai_trace events. Prompt and completion content is captured
 * (privacy mode off) — see recordInputs / recordOutputs in lib/ai/generate.ts.
 */

type SpanProcessorHolder = { posthogSpanProcessor?: PostHogSpanProcessor };

// Held on globalThis so the request bundle and the instrumentation bundle share one processor (flushed by ai-flush.ts).
const holder = globalThis as unknown as SpanProcessorHolder;

export function registerAiTelemetry(): void {
  if (holder.posthogSpanProcessor) return;
  if (!config.NEXT_PUBLIC_POSTHOG_KEY || !config.NEXT_PUBLIC_POSTHOG_ENABLED) {
    if (process.env.NODE_ENV !== "production") {
      console.warn(
        "NEXT_PUBLIC_POSTHOG_KEY variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_KEY is configured",
      );
    }
    return;
  }

  const posthogSpanProcessor = new PostHogSpanProcessor({
    projectToken: config.NEXT_PUBLIC_POSTHOG_KEY,
    host: config.NEXT_PUBLIC_POSTHOG_HOST,
  });
  holder.posthogSpanProcessor = posthogSpanProcessor;

  new NodeSDK({
    resource: resourceFromAttributes({ "service.name": "daily-challenge" }),
    spanProcessors: [posthogSpanProcessor],
  }).start();

  registerTelemetry(
    new OpenTelemetry({
      enrichSpan: ({ runtimeContext }) => ({
        "posthog.distinct_id":
          typeof runtimeContext?.distinctId === "string" ? runtimeContext.distinctId : undefined,
        $ai_session_id:
          typeof runtimeContext?.sessionId === "string" ? runtimeContext.sessionId : undefined,
        $ai_trace_name:
          typeof runtimeContext?.traceName === "string" ? runtimeContext.traceName : undefined,
      }),
    }),
  );
}
