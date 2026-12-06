import Link from "next/link";
import { CalendarDays, Trophy, User } from "lucide-react";
import { SignedIn, SignedOut, SignInButton, UserButton } from "@clerk/nextjs";

import { DevUserSwitcher } from "@/components/dev-user-switcher";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/current-user";
import { config } from "@/lib/env";

/**
 * The only place UI branches on auth mode:
 * - Dev fallbacks: DevUserSwitcher.
 * - Clerk: SignedIn/SignedOut buttons.
 */

export async function SiteHeader() {
  const user = config.devFallbacks ? await getCurrentUser() : null;

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="mx-auto flex h-14 max-w-4xl items-center gap-4 px-4">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <CalendarDays className="size-5 text-primary" />
          <span>Daily Challenge</span>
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
              <SignedIn>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/profile">
                    <User /> Profile
                  </Link>
                </Button>
              </SignedIn>
              <SignedOut>
                <SignInButton mode="modal">
                  <Button size="sm">Sign in</Button>
                </SignInButton>
              </SignedOut>
              <SignedIn>
                <UserButton />
              </SignedIn>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
