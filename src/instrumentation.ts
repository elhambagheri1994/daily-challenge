// Registers PostHog AI Observability (Vercel AI SDK telemetry) once per Node.js server.
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const { registerAiTelemetry } = await import("@/lib/analytics/ai-telemetry");
    registerAiTelemetry();
  } catch (error) {
    console.warn("PostHog AI Observability could not be registered", error);
  }
}

// Next.js calls onRequestError when a Server Component, Route Handler, Server Action
// or proxy throws. This is the one server-side place errors are reported to PostHog.
export async function onRequestError(
  error: unknown,
  request: { path: string; method: string },
  context: { routerKind: string; routeType: string },
): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const { captureServerException } = await import("@/lib/analytics/server");
    await captureServerException(error, {
      request_path: request.path,
      request_method: request.method,
      router_kind: context.routerKind,
      route_type: context.routeType,
    });
  } catch {
    // Error reporting must never fail the request.
  }
}
