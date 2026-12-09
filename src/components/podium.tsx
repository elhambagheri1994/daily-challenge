import { Award } from "lucide-react";

import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

/**
 * Top-3 podium for leaderboards and results pages. Server component.
 * Visual order: 2nd | 1st | 3rd, with the champion elevated.
 */

export type PodiumEntry = {
  rank: number;
  displayName: string;
  totalScore: number;
  subtitle?: string;
};

const STYLES = [
  {
    label: "2nd",
    height: "h-16",
    chip: "bg-gradient-to-b from-silver/80 to-silver/30 text-foreground",
    card: "border-silver/50",
    order: "order-1 sm:order-1",
  },
  {
    label: "1st",
    height: "h-24",
    chip: "bg-gradient-to-b from-gold to-gold/50",
    card: "border-gold/70 shadow-lg shadow-gold/10",
    order: "order-2 sm:order-2",
  },
  {
    label: "3rd",
    height: "h-12",
    chip: "bg-gradient-to-b from-bronze/80 to-bronze/30 text-foreground",
    card: "border-bronze/50",
    order: "order-3 sm:order-3",
  },
];

export function Podium({ entries }: { entries: PodiumEntry[] }) {
  if (entries.length === 0) return null;

  return (
    <div className="flex items-end justify-center gap-3 sm:gap-5">
      {entries.map((entry) => {
        const style = STYLES[entry.rank - 1];
        return (
          <div
            key={entry.rank}
            className={cn(
              "animate-celebrate flex w-full max-w-44 flex-col items-center gap-2 rounded-xl border bg-card p-4",
              style.card,
              style.order,
              entry.rank === 1 && "delay-1 sm:mb-4",
              entry.rank === 2 && "delay-2",
              entry.rank === 3 && "delay-3"
            )}
          >
            {entry.rank === 1 ? (
              <Award className="animate-glow-gold size-7 text-gold" />
            ) : (
              <Avatar name={entry.displayName} className="size-9" />
            )}
            <p className="max-w-full truncate text-sm font-semibold">{entry.displayName}</p>
            {entry.subtitle && (
              <p className="text-xs text-muted-foreground">{entry.subtitle}</p>
            )}
            <p className="text-lg font-bold tabular-nums">{entry.totalScore}</p>
            <div
              className={cn(
                "flex w-full items-center justify-center rounded-md text-xs font-bold text-white",
                style.height,
                style.chip
              )}
            >
              {style.label}
            </div>
          </div>
        );
      })}
    </div>
  );
}
