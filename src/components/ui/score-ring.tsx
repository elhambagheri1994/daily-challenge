import { cn } from "@/lib/utils";

/**
 * Circular score ring (SVG, server-renderable). Shows score/max with the
 * percentage as the ring fill.
 */
export function ScoreRing({
  score,
  max,
  size = 96,
  className,
}: {
  score: number;
  max: number;
  size?: number;
  className?: string;
}) {
  const percent = max > 0 ? Math.max(0, Math.min(100, Math.round((score / max) * 100))) : 0;
  const stroke = 8;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - percent / 100);

  const colorClass =
    percent >= 75
      ? "text-emerald-500"
      : percent >= 40
        ? "text-primary"
        : "text-rose-500";

  return (
    <div
      className={cn("relative inline-flex items-center justify-center", className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          className="stroke-border"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className={cn("stroke-current transition-[stroke-dashoffset] duration-700", colorClass)}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-bold tabular-nums leading-none">{score}</span>
        <span className="text-[10px] text-muted-foreground">/ {max}</span>
      </div>
    </div>
  );
}
