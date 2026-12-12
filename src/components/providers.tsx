"use client";

import { getSafeRedirectTo } from "@better-auth-ui/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

import { AuthProvider } from "@/components/auth/auth-provider";
import { Toaster } from "@/components/ui/sonner";
import { authClient } from "@/lib/auth/client";

const queryClient = new QueryClient();

/**
 * App-wide client providers.
 * - Neon Auth enabled: TanStack Query + Better Auth UI's AuthProvider.
 * - Dev fallbacks (or missing config): no auth context — the app uses the
 *   dev cookie instead, and the auth UI would only error against the
 *   unconfigured /api/auth proxy.
 */
export function Providers({
  children,
  authEnabled,
}: {
  children: ReactNode;
  authEnabled: boolean;
}) {
  const router = useRouter();

  if (!authEnabled) {
    return (
      <>
        {children}
        <Toaster />
      </>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider
        authClient={authClient}
        emailAndPassword={{ requireEmailVerification: false }}
        navigate={({ to, replace }) => {
          const path = getSafeRedirectTo(to, window.location.origin);
          const target = path.startsWith("//") ? "/" : path;
          if (replace) router.replace(target);
          else router.push(target);
        }}
        Link={Link}
        redirectTo="/"
      >
        {children}
        <Toaster />
      </AuthProvider>
    </QueryClientProvider>
  );
}
