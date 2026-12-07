import { cn } from "@/lib/utils";

/**
 * Deterministic initials avatar — same person always gets the same color,
 * no image assets needed. Server-renderable.
 */

const HUES = [268, 300, 199, 160, 25, 330, 45, 220] as const;

function hueFor(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return HUES[Math.abs(hash) % HUES.length];
}

export function Avatar({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  const hue = hueFor(name);
  const initials = name
    .split(/\s+/)
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
        className
      )}
      style={{
        backgroundColor: `oklch(0.85 0.09 ${hue} / 0.35)`,
        color: `oklch(0.45 0.15 ${hue})`,
      }}
    >
      {initials || "?"}
    </span>
  );
}
