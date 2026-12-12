import { NextResponse, type NextRequest } from "next/server";

import { config as appConfig } from "@/lib/env";
import { getAuth } from "@/lib/auth/server";

/**
 * Next.js 16 proxy (formerly middleware).
 *
 * The implementation is selected at module load from static build-time env:
 * - Dev fallbacks / missing Neon Auth config: no-op (auth is a dev cookie
 *   read in RSC/actions, or the app renders signed-out).
 * - Production: Neon Auth's middleware, which protects non-public routes
 *   and powers the session in RSC and actions.
 */

const handler =
  appConfig.devFallbacks || !appConfig.neonAuthEnabled
    ? null
    : getAuth().middleware({
        loginUrl: "/auth/sign-in",
        publicRoutes: [
          "/",
          "/leaderboard",
          "/history",
          "/challenges",
          // Authenticated by Bearer CRON_SECRET inside the route itself.
          "/api/cron/generate-challenge",
          "/api/dev",
          "/api/debug-db",
        ],
      });

export default function proxy(request: NextRequest) {
  if (!handler) {
    return NextResponse.next();
  }
  return handler(request);
}

export const config = {
  matcher: [
    // Skip Next.js internals and static files.
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
