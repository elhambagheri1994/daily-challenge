"use client";

import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";

/**
 * Counts a number up from 0 on mount with an ease-out curve. Server-rendered
 * HTML and the first client render show the final value (no hydration
 * mismatch); the animation only starts in useEffect. Snaps instantly under
 * prefers-reduced-motion.
 */
export function CountUp({
  value,
  duration = 900,
  className,
}: {
  value: number;
  duration?: number;
  className?: string;
}) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (value <= 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let raf: number;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(eased * value));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  return <span className={cn("tabular-nums", className)}>{display}</span>;
}
