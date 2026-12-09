import { eq } from "drizzle-orm";
import { auth, currentUser } from "@clerk/nextjs/server";

import { db } from "@/db";
import { participants } from "@/db/schema";
import { config } from "@/lib/env";
import { capture } from "@/lib/analytics/server";

import { getDevUser } from "./dev-user";

export type SessionUser = {
  userId: string;
  displayName: string;
  isAdmin: boolean;
};

/**
 * The single auth seam for the whole app.
 * - Dev fallbacks: HMAC dev cookie (see dev-user.ts).
 * - Production: Clerk session; role comes from server-side session claims
 *   (publicMetadata.role) — never from client input.
 */
export async function getCurrentUser(): Promise<SessionUser | null> {
  if (config.devFallbacks) {
    return getDevUser();
  }
  // Clerk disabled (test keys on Vercel — see lib/env.ts): signed-out mode.
  if (!config.clerkEnabled) return null;
  return clerkGetCurrentUser();
}

async function clerkGetCurrentUser(): Promise<SessionUser | null> {
  // TEMPORARY GUARD: Clerk dev-instance keys (pk_test/sk_test) throw on
  // non-localhost origins ("dev-browser-missing"), which crashed every page
  // render (React #441). Degrade to signed-out instead until production
  // (pk_live/sk_live) keys are configured on Vercel.
  try {
    const { userId } = await auth();
    if (!userId) return null;

    const user = await currentUser();
    const claimsRole = user?.publicMetadata?.role;
    const isAdmin = claimsRole === "admin";

    // Keep the public display name in sync with the identity provider.
    const displayName =
      [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() ||
      user?.username ||
      "Anonymous";

    const existing = await db.query.participants.findFirst({
      where: eq(participants.id, userId),
    });

    if (!existing) {
      await db.insert(participants).values({ id: userId, displayName });
      capture({ event: "user_signed_up", distinctId: userId });
    } else if (existing.displayName !== displayName) {
      await db
        .update(participants)
        .set({ displayName, updatedAt: new Date() })
        .where(eq(participants.id, userId));
    }

    return { userId, displayName, isAdmin };
  } catch (error) {
    console.warn("Clerk auth failed; treating request as signed out.", error);
    return null;
  }
}
