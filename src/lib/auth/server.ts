import { createNeonAuth } from "@neon/auth/next/server";

/**
 * Lazy singletons for the Neon Auth (Managed Better Auth) server instance
 * and its route handler. Constructed on first use so that DEV_FALLBACKS-only
 * local development (no NEON_AUTH_* env vars) never crashes at module load
 * or during `next build` page-data collection.
 */
let auth: ReturnType<typeof createNeonAuth> | null = null;
let handler: ReturnType<ReturnType<typeof createNeonAuth>["handler"]> | null =
  null;

export function getAuth() {
  if (!auth) {
    auth = createNeonAuth({
      baseUrl: process.env.NEON_AUTH_BASE_URL!,
      cookies: { secret: process.env.NEON_AUTH_COOKIE_SECRET! },
    });
  }
  return auth;
}

export function getAuthHandler() {
  if (!handler) {
    handler = getAuth().handler();
  }
  return handler;
}

export type NeonAuth = ReturnType<typeof createNeonAuth>;
