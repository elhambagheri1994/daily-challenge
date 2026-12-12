import { createAuthClient } from "@neon/auth/next";

/**
 * Browser auth client. Takes no arguments: it talks to the same-origin
 * proxy route at /api/auth (see src/app/api/auth/[...path]/route.ts).
 */
export const authClient = createAuthClient();
