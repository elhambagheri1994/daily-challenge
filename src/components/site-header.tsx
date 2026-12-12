import Link from "next/link";
import { CalendarDays, Trophy, User } from "lucide-react";

import { DevUserSwitcher } from "@/components/dev-user-switcher";
import { SignOutButton } from "@/components/sign-out-button";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/current-user";
import { config } from "@/lib/env";

/**
 * The only place UI branches on auth mode:
 * - Dev fallbacks: DevUserSwitcher.
 * - Neon Auth: session-based links + sign-in/sign-out.
 */

export async function SiteHeader() {
  const user = await getCurrentUser();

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
          <Button render={<Link href="/history" />} variant="ghost" size="sm">
            History
          </Button>
          <Button render={<Link href="/leaderboard" />} variant="ghost" size="sm">
            <Trophy /> Leaderboard
          </Button>
          {config.devFallbacks ? (
            <>
              {user && (
                <Button render={<Link href="/profile" />} variant="ghost" size="sm">
                  <User /> Profile
                </Button>
              )}
              {user?.isAdmin && (
                <Button render={<Link href="/admin" />} variant="ghost" size="sm">
                  Admin
                </Button>
              )}
              <DevUserSwitcher currentUserId={user?.userId ?? null} />
            </>
          ) : config.neonAuthEnabled ? (
            <>
              {user && (
                <Button render={<Link href="/profile" />} variant="ghost" size="sm">
                  <User /> Profile
                </Button>
              )}
              {user?.isAdmin && (
                <Button render={<Link href="/admin" />} variant="ghost" size="sm">
                  Admin
                </Button>
              )}
              {user ? (
                <SignOutButton />
              ) : (
                <Button render={<Link href="/auth/sign-in" />} size="sm">
                  Sign in
                </Button>
              )}
            </>
          ) : null}
        </nav>
      </div>
    </header>
  );
}
