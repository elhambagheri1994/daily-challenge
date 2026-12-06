import { createOpenRouter } from "@openrouter/ai-sdk-provider";

import { config } from "@/lib/env";

/**
 * OpenRouter is the single AI gateway: it routes to whichever free models the
 * env vars name and retries across providers. Model IDs are env-configurable
 * because free-model availability churns.
 */

const openrouter = createOpenRouter({
  apiKey: config.OPENROUTER_API_KEY ?? "mock-key",
});

export function generationModel() {
  return openrouter(config.AI_GENERATION_MODEL);
}

export function fallbackModel() {
  return openrouter(config.AI_FALLBACK_MODEL);
}

export function evaluationModel() {
  return openrouter(config.evaluationModel);
}
