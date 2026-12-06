import crypto from "node:crypto";
import { cookies } from "next/headers";

import type { SessionUser } from "./current-user";

/**
 * Dev-fallback auth: an HMAC-signed cookie stands in for Clerk.
 * Only reachable when config.devFallbacks is true (never in production —
 * enforced in lib/env.ts).
 */

const COOKIE_NAME = "dev_user";
const DEV_SECRET = "daily-challenge-dev-only-secret";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

export const devUserPresets = [
  { id: "dev-admin", name: "Dev Admin", role: "admin" as const },
  { id: "dev-alice", name: "Alice Chen", role: "participant" as const },
  { id: "dev-bob", name: "Bob Kumar", role: "participant" as const },
] as const;

function sign(payload: string): string {
  return crypto.createHmac("sha256", DEV_SECRET).update(payload).digest("base64url");
}

function encode(user: SessionUser): string {
  const payload = Buffer.from(
    JSON.stringify({ userId: user.userId, displayName: user.displayName, isAdmin: user.isAdmin })
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

function decode(raw: string): SessionUser | null {
  const [payload, signature] = raw.split(".");
  if (!payload || !signature) return null;
  const expected = sign(payload);
  if (
    expected.length !== signature.length ||
    !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))
  ) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString()) as SessionUser;
    if (typeof parsed.userId !== "string" || typeof parsed.displayName !== "string") {
      return null;
    }
    return { userId: parsed.userId, displayName: parsed.displayName, isAdmin: Boolean(parsed.isAdmin) };
  } catch {
    return null;
  }
}

/** Reads the dev session from cookies. Returns null when signed out. */
export async function getDevUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const raw = store.get(COOKIE_NAME)?.value;
  return raw ? decode(raw) : null;
}

/** Sets the dev session cookie (used by the /api/dev/whoami route). */
export async function setDevUser(user: SessionUser): Promise<void> {
  const store = await cookies();
  store.set(COOKIE_NAME, encode(user), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

/** Clears the dev session cookie. */
export async function clearDevUser(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}
