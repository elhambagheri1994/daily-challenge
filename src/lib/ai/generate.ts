import { generateObject, generateText, type LanguageModel } from "ai";
import { z } from "zod";

import { fallbackModel, generationModel } from "./config";
import { RateLimitError, checkRateLimit } from "./ratelimit";
import { flushAiTelemetry } from "@/lib/analytics/ai-flush";

/**
 * Structured-output robustness ladder for free models, which vary widely in
 * json-schema/tool-call support:
 *
 *   1. generateObject (mapped to tool-call / json-schema by OpenRouter)
 *   2. generateText with "return ONLY JSON" + extract + schema.parse
 *   3. one repair round against the zod errors
 *   4. the whole ladder again with the fallback model
 *
 * Rate-limit errors propagate immediately: OpenRouter free-tier limits are
 * account-wide, so switching models cannot help.
 */

const TIMEOUT_MS = 90_000;

/** PostHog AI Observability attribution; omit distinctId when no user is in scope. */
export type AiTelemetryContext = {
  distinctId?: string;
  sessionId?: string;
  traceName?: string;
};

type LadderOptions<T extends z.ZodType> = {
  schema: T;
  system: string;
  prompt: string;
  telemetry?: AiTelemetryContext;
};

/** Telemetry settings for generateText calls (generateObject takes no runtime context in AI SDK v7). */
function textTelemetry(context: AiTelemetryContext | undefined) {
  return {
    runtimeContext: {
      distinctId: context?.distinctId,
      sessionId: context?.sessionId,
      traceName: context?.traceName,
    },
    telemetry: {
      includeRuntimeContext: { distinctId: true, sessionId: true, traceName: true },
    },
  };
}

export async function generateStructured<T extends z.ZodType>(
  options: LadderOptions<T>
): Promise<z.infer<T>> {
  try {
    return await runLadder(options, generationModel);
  } catch (error) {
    if (error instanceof RateLimitError) throw error;
    if (isRateLimitApiError(error)) throw new RateLimitError("minute");
    return await runLadder(options, fallbackModel);
  } finally {
    await flushAiTelemetry();
  }
}

async function runLadder<T extends z.ZodType>(
  options: LadderOptions<T>,
  model: () => LanguageModel
): Promise<z.infer<T>> {
  checkRateLimit();

  try {
    const { object } = await generateObject({
      model: model(),
      schema: options.schema,
      system: options.system,
      prompt: options.prompt,
      maxRetries: 2,
      abortSignal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return options.schema.parse(object);
  } catch {
    // Model may not support structured output — fall through to plain JSON.
  }

  const raw = await requestJson(options, model);
  return parseWithRepair(raw, options, model);
}

async function requestJson<T extends z.ZodType>(
  options: LadderOptions<T>,
  model: () => LanguageModel
): Promise<string> {
  const { text } = await generateText({
    model: model(),
    system: options.system,
    prompt: `${options.prompt}\n\nIMPORTANT: Respond with ONLY a single valid JSON value that conforms to this TypeScript type — no markdown fences, no commentary:\n${jsonShape(options.schema)}`,
    maxRetries: 2,
    abortSignal: AbortSignal.timeout(TIMEOUT_MS),
    ...textTelemetry(options.telemetry),
  });
  return text;
}

async function parseWithRepair<T extends z.ZodType>(
  raw: string,
  options: LadderOptions<T>,
  model: () => LanguageModel
): Promise<z.infer<T>> {
  const first = parseJsonCandidate(raw, options.schema);
  if (first !== null) return first;

  // One repair round: show the model its invalid JSON and the zod errors.
  const { text } = await generateText({
    model: model(),
    prompt: [
      "The following JSON is invalid. Fix it so it validates against the described shape.",
      "Return ONLY the corrected JSON — no markdown fences, no commentary.",
      "",
      "Validation errors:",
      jsonShape(options.schema),
      "",
      "Invalid JSON:",
      raw.slice(0, 8000),
    ].join("\n"),
    maxRetries: 1,
    abortSignal: AbortSignal.timeout(TIMEOUT_MS),
    ...textTelemetry(options.telemetry),
  });

  const repaired = parseJsonCandidate(text, options.schema);
  if (repaired !== null) return repaired;

  throw new Error("AI returned unparseable JSON after repair attempt");
}

function parseJsonCandidate<T extends z.ZodType>(raw: string, schema: T): z.infer<T> | null {
  for (const candidate of extractJsonCandidates(raw)) {
    try {
      return schema.parse(JSON.parse(candidate)) as z.infer<T>;
    } catch {
      // try the next candidate
    }
  }
  return null;
}

/** Pulls every plausible JSON object/array out of a model response. */
function* extractJsonCandidates(text: string): Generator<string> {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced) yield fenced[1];
  const start = text.search(/[[{]/);
  if (start >= 0) {
    const open = text[start];
    const close = open === "{" ? "}" : "]";
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = start; i < text.length; i++) {
      const ch = text[i];
      if (inString) {
        if (escaped) escaped = false;
        else if (ch === "\\") escaped = true;
        else if (ch === '"') inString = false;
        continue;
      }
      if (ch === '"') inString = true;
      else if (ch === open) depth++;
      else if (ch === close) {
        depth--;
        if (depth === 0) yield text.slice(start, i + 1);
      }
    }
  }
  yield text;
}

/** Renders the zod schema shape as a hint for plain-JSON prompting. */
function jsonShape(schema: z.ZodType): string {
  try {
    return JSON.stringify(z.toJSONSchema(schema as never), null, 2).slice(0, 3000);
  } catch {
    return "(see system prompt description)";
  }
}

function isRateLimitApiError(error: unknown): boolean {
  const status = (error as { statusCode?: number; status?: number }) ?? {};
  return status.statusCode === 429 || status.status === 429;
}
