"use client";

import posthog from "posthog-js";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const presets = [
  { id: "signed-out", label: "Signed out" },
  { id: "dev-admin", label: "Dev Admin (admin)" },
  { id: "dev-alice", label: "Alice Chen (participant)" },
  { id: "dev-bob", label: "Bob Kumar (participant)" },
] as const;

/**
 * Keeps the PostHog browser identity in step with the signed-in user (any auth mode).
 * The distinct id is the app's stable user id (Clerk user id / dev preset id), never an
 * email or name. Renders nothing; the effect only re-runs when the signed-in user changes,
 * not per page or event.
 */
export function PostHogIdentifier({
  userId,
  displayName,
  isAdmin,
}: {
  userId: string | null;
  displayName?: string;
  isAdmin?: boolean;
}) {
  useEffect(() => {
    // posthog-js is left uninitialized when PostHog is disabled or unconfigured.
    if (!posthog.__loaded) return;
    const identified = posthog.get_property("$user_state") === "identified";

    if (!userId) {
      // Logout: leave the identified session so the next user starts clean.
      if (identified) posthog.reset();
      return;
    }

    if (identified && posthog.get_distinct_id() === userId) return;
    // Switching directly between accounts: start clean before identifying.
    if (identified) posthog.reset();
    posthog.identify(userId, {
      name: displayName,
      role: isAdmin ? "admin" : "participant",
    });
  }, [userId, displayName, isAdmin]);

  return null;
}

export function DevUserSwitcher({ currentUserId }: { currentUserId: string | null }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [value, setValue] = useState<string>(
    presets.find((p) => p.id === currentUserId)?.id ?? "signed-out"
  );

  async function switchUser(preset: string) {
    setValue(preset);
    await fetch("/api/dev/whoami", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ preset }),
    });
    startTransition(() => router.refresh());
  }

  return (
    <div className="flex items-center gap-2">
      <span className="hidden text-xs text-muted-foreground sm:inline">Dev session</span>
      <Select value={value} onValueChange={switchUser} disabled={pending}>
        <SelectTrigger size="sm" className="w-[190px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {presets.map((p) => (
            <SelectItem key={p.id} value={p.id}>
              {p.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
