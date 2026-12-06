import { config } from "dotenv";

/**
 * Standalone scripts (seed, drizzle-kit) run outside Next.js, which normally
 * loads .env.local. Import this module FIRST so env.ts sees the variables.
 */
config({ path: ".env.local", quiet: true });
config({ path: ".env", quiet: true });
