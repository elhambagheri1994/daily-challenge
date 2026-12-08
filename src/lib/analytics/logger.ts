import { SeverityNumber, type AnyValueMap, type Logger } from "@opentelemetry/api-logs";
import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { BatchLogRecordProcessor, LoggerProvider } from "@opentelemetry/sdk-logs";

import { config } from "@/lib/env";

/**
 * PostHog Logs (OpenTelemetry OTLP). A dedicated logger: ONLY lines emitted
 * through logEvent() below are exported — the app's console / existing logging
 * is untouched. The logger comes from the LoggerProvider built here, never the
 * global `logs` API. Emitting is fire-and-forget (batched in the background);
 * the provider is flushed only at process shutdown. Never throws.
 * Lines must never carry secrets, request bodies, answer text, or user data.
 */

let provider: LoggerProvider | null = null;
let logger: Logger | null = null;
let warned = false;

function getLogger(): Logger | null {
  if (logger) return logger;
  if (!config.NEXT_PUBLIC_POSTHOG_KEY || !config.NEXT_PUBLIC_POSTHOG_ENABLED) {
    if (!warned && process.env.NODE_ENV !== "production") {
      warned = true;
      console.warn(
        "NEXT_PUBLIC_POSTHOG_KEY variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_KEY is configured",
      );
    }
    return null;
  }

  const host = config.NEXT_PUBLIC_POSTHOG_HOST.replace(/\/+$/, "");
  provider = new LoggerProvider({
    resource: resourceFromAttributes({ "service.name": "daily-challenge" }),
    processors: [
      new BatchLogRecordProcessor({
        exporter: new OTLPLogExporter({
          url: `${host}/i/v1/logs`,
          headers: {
            Authorization: `Bearer ${config.NEXT_PUBLIC_POSTHOG_KEY}`,
            "Content-Type": "application/json",
          },
        }),
      }),
    ],
  });
  logger = provider.getLogger("daily-challenge");

  // Flush queued lines when the process winds down; never wait on delivery elsewhere.
  if (typeof process.once === "function") {
    process.once("beforeExit", () => {
      void shutdownLogs();
    });
  }
  return logger;
}

type Level = "info" | "warn" | "error";

const severity: Record<Level, SeverityNumber> = {
  info: SeverityNumber.INFO,
  warn: SeverityNumber.WARN,
  error: SeverityNumber.ERROR,
};

export function logEvent(
  level: Level,
  body: string,
  attributes: AnyValueMap & { posthogDistinctId?: string } = {},
): void {
  try {
    getLogger()?.emit({
      body,
      severityNumber: severity[level],
      severityText: level.toUpperCase(),
      attributes,
    });
  } catch {
    // Logging must never break a user flow.
  }
}

export async function shutdownLogs(): Promise<void> {
  try {
    await Promise.race([provider?.shutdown(), new Promise((resolve) => setTimeout(resolve, 2000))]);
  } catch {
    // Logging must never break shutdown.
  }
}
