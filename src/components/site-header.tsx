import Link from "next/link";
import { CalendarDays, Trophy, User } from "lucide-react";
import { Show, SignInButton, UserButton } from "@clerk/nextjs";

import { DevUserSwitcher, PostHogIdentifier } from "@/components/dev-user-switcher";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/current-user";
import { config } from "@/lib/env";

/**
 * The only place UI branches on auth mode:
 * - Dev fallbacks: DevUserSwitcher.
 * - Clerk: Show signed-in/signed-out buttons.
 */

/**
 * Resolves the signed-in user on the server (works in both auth modes) and hands the
 * stable user id to the browser so PostHog identifies/resets it. Renders nothing visible.
 */
export async function PostHogIdentity() {
  let user = null;
  try {
    user = await getCurrentUser();
  } catch {
    // Identification must never break page rendering.
  }
  return (
    <PostHogIdentifier
      userId={user?.userId ?? null}
      displayName={user?.displayName}
      isAdmin={user?.isAdmin}
    />
  );
}

export async function SiteHeader() {
  const user = config.devFallbacks ? await getCurrentUser() : null;

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="mx-auto flex h-14 max-w-4xl items-center gap-4 px-4">
        <Link href="/" className="flex items-center gap-2.5 font-semibold">
          <span className="bg-brand-gradient flex size-8 items-center justify-center rounded-lg text-white shadow-md shadow-primary/25">
            <CalendarDays className="size-4.5" />
          </span>
          <span className="text-gradient">Daily Challenge</span>
        </Link>
        <nav className="ml-auto flex items-center gap-1">
          <Button asChild variant="ghost" size="sm">
            <Link href="/history">History</Link>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link href="/leaderboard">
              <Trophy /> Leaderboard
            </Link>
          </Button>
          {config.devFallbacks ? (
            <>
              {user && (
                <Button asChild variant="ghost" size="sm">
                  <Link href="/profile">
                    <User /> Profile
                  </Link>
                </Button>
              )}
              {user?.isAdmin && (
                <Button asChild variant="ghost" size="sm">
                  <Link href="/admin">Admin</Link>
                </Button>
              )}
              <DevUserSwitcher currentUserId={user?.userId ?? null} />
            </>
          ) : (
            <>
              <Show when="signed-in">
                <Button asChild variant="ghost" size="sm">
                  <Link href="/profile">
                    <User /> Profile
                  </Link>
                </Button>
              </Show>
              <Show when="signed-out">
                <SignInButton mode="modal">
                  <Button size="sm">Sign in</Button>
                </SignInButton>
              </Show>
              <Show when="signed-in">
                <UserButton />
              </Show>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
