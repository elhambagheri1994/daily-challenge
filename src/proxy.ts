import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { clerkMiddleware } from "@clerk/nextjs/server";

import { config as appConfig } from "@/lib/env";

/**
 * Next.js 16 proxy (formerly middleware).
 *
 * The implementation is selected at module load from static build-time env:
 * - Dev fallbacks: no-op (auth is a dev cookie read in RSC/actions).
 * - Clerk disabled (test keys on Vercel — see lib/env.ts): no-op, signed-out mode.
 * - Production: Clerk's middleware, which powers auth() in RSC and actions.
 */

const clerkHandler =
  appConfig.devFallbacks || !appConfig.clerkEnabled ? null : clerkMiddleware();

export default function proxy(
  request: NextRequest,
  event: NextFetchEvent
) {
  if (!clerkHandler) {
    return NextResponse.next();
  }
  return clerkHandler(request, event);
}

export const config = {
  matcher: [
    // Skip Next.js internals and static files.
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
