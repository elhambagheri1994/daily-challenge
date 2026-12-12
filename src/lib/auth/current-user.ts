import { eq } from "drizzle-orm";

import { db } from "@/db";
import { participants } from "@/db/schema";
import { config } from "@/lib/env";
import { capture } from "@/lib/analytics/server";

import { getAuth } from "./server";
import { getDevUser } from "./dev-user";

export type SessionUser = {
  userId: string;
  displayName: string;
  isAdmin: boolean;
};

/**
 * The single auth seam for the whole app.
 * - Dev fallbacks: HMAC dev cookie (see dev-user.ts).
 * - Production: Neon Auth (Managed Better Auth) session; the admin role
 *   comes from the server-only ADMIN_EMAILS list — never from client input.
 */
export async function getCurrentUser(): Promise<SessionUser | null> {
  if (config.devFallbacks) {
    return getDevUser();
  }
  // Neon Auth not configured (e.g. missing env vars): signed-out mode.
  if (!config.neonAuthEnabled) return null;
  return neonAuthGetCurrentUser();
}

async function neonAuthGetCurrentUser(): Promise<SessionUser | null> {
  try {
    const { data: session, error } = await getAuth().getSession();
    if (error) {
      console.warn("Neon Auth getSession error; treating as signed out.", error);
      return null;
    }
    const user = session?.user;
    if (!user) return null;

    const displayName = user.name?.trim() || user.email || "Anonymous";
    const isAdmin = isAdminEmail(user.email);

    // Keep the public display name in sync with the identity provider.
    const existing = await db.query.participants.findFirst({
      where: eq(participants.id, user.id),
    });

    if (!existing) {
      await db.insert(participants).values({ id: user.id, displayName });
      capture({ event: "user_signed_up", distinctId: user.id });
    } else if (existing.displayName !== displayName) {
      await db
        .update(participants)
        .set({ displayName, updatedAt: new Date() })
        .where(eq(participants.id, user.id));
    }

    return { userId: user.id, displayName, isAdmin };
  } catch (error) {
    console.warn("Neon Auth failed; treating request as signed out.", error);
    return null;
  }
}

function isAdminEmail(email: string | undefined | null): boolean {
  if (!email) return false;
  const adminEmails = (config.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return adminEmails.includes(email.toLowerCase());
}
