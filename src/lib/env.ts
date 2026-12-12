import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  OPENROUTER_API_KEY: z.string().optional(),
  AI_GENERATION_MODEL: z.string().default("particle-ai/particle-1:free"),
  AI_FALLBACK_MODEL: z.string().default("meta-llama/llama-3.3-70b-instruct:free"),
  AI_EVALUATION_MODEL: z.string().optional(),
  // Neon Auth (Managed Better Auth). NEON_AUTH_BASE_URL is written by
  // `neon env pull` / `neon deploy` once `auth: true` is set in neon.ts.
  NEON_AUTH_BASE_URL: z.string().optional(),
  // Generate with: openssl rand -base64 32
  NEON_AUTH_COOKIE_SECRET: z.string().optional(),
  // Comma-separated list of emails granted the admin role.
  ADMIN_EMAILS: z.string().optional(),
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
const hasNeonAuthVars = Boolean(
  env.NEON_AUTH_BASE_URL && env.NEON_AUTH_COOKIE_SECRET
);
if (!hasNeonAuthVars && !env.DEV_FALLBACKS) {
  throw new Error(
    "NEON_AUTH_BASE_URL and NEON_AUTH_COOKIE_SECRET are required unless DEV_FALLBACKS=true (mock auth mode)."
  );
}

export const config = {
  ...env,
  /** Mock auth + mock AI are active. Never true in production (enforced above). */
  devFallbacks: env.DEV_FALLBACKS,
  /** Neon Auth is wired up with both required vars. */
  neonAuthEnabled: hasNeonAuthVars,
  /** Real OpenRouter AI is available (vs deterministic mock). */
  aiEnabled: Boolean(env.OPENROUTER_API_KEY),
  /** Default evaluation model to the fallback model to conserve primary quota. */
  evaluationModel: env.AI_EVALUATION_MODEL ?? env.AI_FALLBACK_MODEL,
} as const;

export type Config = typeof config;
