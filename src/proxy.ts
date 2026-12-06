import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { clerkMiddleware } from "@clerk/nextjs/server";

import { config as appConfig } from "@/lib/env";

/**
 * Next.js 16 proxy (formerly middleware).
 *
 * The implementation is selected at module load from static build-time env:
 * - Dev fallbacks: no-op (auth is a dev cookie read in RSC/actions).
 * - Production: Clerk's middleware, which powers auth() in RSC and actions.
 */

const clerkHandler = clerkMiddleware();

export default function proxy(
  request: NextRequest,
  event: NextFetchEvent
) {
  if (appConfig.devFallbacks) {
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
