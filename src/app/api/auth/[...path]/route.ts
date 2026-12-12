import { getAuthHandler } from "@/lib/auth/server";

/**
 * Catch-all proxy route forwarding auth requests to the branch's Managed
 * Better Auth instance (sign-in, sign-up, session, sign-out, etc.).
 * Handlers resolve lazily so builds without NEON_AUTH_* env vars succeed.
 */
type AuthRouteContext = { params: Promise<{ path: string[] }> };

export function GET(request: Request, context: AuthRouteContext) {
  return getAuthHandler().GET(request, context);
}

export function POST(request: Request, context: AuthRouteContext) {
  return getAuthHandler().POST(request, context);
}

export function PUT(request: Request, context: AuthRouteContext) {
  return getAuthHandler().PUT(request, context);
}

export function DELETE(request: Request, context: AuthRouteContext) {
  return getAuthHandler().DELETE(request, context);
}

export function PATCH(request: Request, context: AuthRouteContext) {
  return getAuthHandler().PATCH(request, context);
}
