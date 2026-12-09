import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  OPENROUTER_API_KEY: z.string().optional(),
  AI_GENERATION_MODEL: z.string().default("particle-ai/particle-1:free"),
  AI_FALLBACK_MODEL: z.string().default("meta-llama/llama-3.3-70b-instruct:free"),
  AI_EVALUATION_MODEL: z.string().optional(),
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string().optional(),
  CLERK_SECRET_KEY: z.string().optional(),
  CRON_SECRET: z.string().optional(),
  NEXT_PUBLIC_POSTHOG_KEY: z.string().optional(),
  NEXT_PUBLIC_POSTHOG_HOST: z.string().default("https://us.i.posthog.com"),
  NEXT_PUBLIC_POSTHOG_ENABLED: z
    .string()
    .default("false")
    .transform((v) => v === "true"),
  NEXT_PUBLIC_APP_URL: z.string().default("http://localhost:3000"),
  DEV_FALLBACKS: z
    .string()
    .default("false")
    .transform((v) => v === "true"),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  // Fail fast with a readable message instead of a cryptic runtime error later.
  const issues = parsed.error.issues
    .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
    .join("\n");
  throw new Error(`Invalid environment configuration:\n${issues}`);
}

const env = parsed.data;

// Cross-field rules.
// The hard prohibition targets deployments: mock auth/AI must never run in a
// hosted environment. Local `pnpm build` / `pnpm start` with DEV_FALLBACKS
// remains allowed — that is the point of the fallbacks.
if (process.env.VERCEL === "1" && env.DEV_FALLBACKS) {
  throw new Error("DEV_FALLBACKS=true is forbidden on Vercel deployments.");
}
if (!env.OPENROUTER_API_KEY && !env.DEV_FALLBACKS) {
  throw new Error(
    "OPENROUTER_API_KEY is required unless DEV_FALLBACKS=true (mock AI mode)."
  );
}
const hasClerkKeys = Boolean(
  env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && env.CLERK_SECRET_KEY
);
if (!hasClerkKeys && !env.DEV_FALLBACKS) {
  throw new Error(
    "Clerk keys are required unless DEV_FALLBACKS=true (mock auth mode)."
  );
}
// TEMPORARY GUARD: Clerk dev-instance keys (pk_test_) cannot authenticate on
// deployed origins — the dev browser only works on localhost — and Clerk's
// auth() throw crashed every page render (React #441). On Vercel, test keys
// disable Clerk entirely (app renders signed-out). Locally (VERCEL unset)
// test keys stay valid for development. Remove once pk_live_/sk_live_ keys
// are configured.
const isTestClerkKey =
  env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.startsWith("pk_test_") ?? false;
const clerkEnabled = hasClerkKeys && !(process.env.VERCEL === "1" && isTestClerkKey);

export const config = {
  ...env,
  /** Mock auth + mock AI are active. Never true in production (enforced above). */
  devFallbacks: env.DEV_FALLBACKS,
  /** Clerk is wired up with usable (non-test, on Vercel) keys. */
  clerkEnabled,
  /** Real OpenRouter AI is available (vs deterministic mock). */
  aiEnabled: Boolean(env.OPENROUTER_API_KEY),
  /** Default evaluation model to the fallback model to conserve primary quota. */
  evaluationModel: env.AI_EVALUATION_MODEL ?? env.AI_FALLBACK_MODEL,
} as const;

export type Config = typeof config;
