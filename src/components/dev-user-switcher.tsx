"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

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
      <Select
        value={value}
        onValueChange={(v) => v && switchUser(v)}
        disabled={pending}
      >
        <SelectTrigger size="sm" className="w-[190px]">
          <SelectValue>
            {presets.find((p) => p.id === value)?.label ?? "Signed out"}
          </SelectValue>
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
