import { NextResponse } from "next/server";

import { devUserPresets, setDevUser, clearDevUser } from "@/lib/auth/dev-user";
import { config } from "@/lib/env";

/**
 * Dev-fallback session management. Only exists when DEV_FALLBACKS=true;
 * returns 404 otherwise so this endpoint can never be used to forge a
 * session in production.
 */

export async function POST(request: Request) {
  if (!config.devFallbacks) {
    return new NextResponse("Not found", { status: 404 });
  }

  const body = (await request.json().catch(() => null)) as { preset?: string } | null;
  if (body?.preset === "signed-out") {
    await clearDevUser();
    return NextResponse.json({ signedIn: false });
  }

  const preset = devUserPresets.find((p) => p.id === body?.preset);
  if (!preset) {
    return NextResponse.json({ error: "Unknown preset" }, { status: 400 });
  }

  await setDevUser({ userId: preset.id, displayName: preset.name, isAdmin: preset.role === "admin" });
  return NextResponse.json({ signedIn: true, userId: preset.id, displayName: preset.name });
}
