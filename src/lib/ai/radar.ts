/**
 * Daily briefing rotation for the "Engineering Intelligence" radar.
 *
 * The deep-dive concept rotates through eight areas (per the product spec),
 * and the topic mix stays roughly 40% AI engineering, 40% software
 * engineering, 20% frontend. Briefings publish Saturday–Wednesday only.
 */

export const DEEP_DIVE_ROTATION = [
  "distributed systems and reliability",
  "system design and architecture",
  "backend and databases",
  "networking and operating systems",
  "cloud and platform",
  "AI engineering and agents",
  "languages, runtimes, compilers",
  "performance and security",
] as const;

/** Deep-dive topic for the Nth briefing (deterministic rotation). */
export function deepDiveTopic(briefingCount: number): string {
  return DEEP_DIVE_ROTATION[
    ((briefingCount % DEEP_DIVE_ROTATION.length) + DEEP_DIVE_ROTATION.length) %
    DEEP_DIVE_ROTATION.length
  ];
}

/**
 * Briefings publish Saturday–Wednesday; never Thursday or Friday.
 * `date` is a `YYYY-MM-DD` UTC string.
 */
export function isBriefingDay(date: string): boolean {
  const day = new Date(`${date}T00:00:00.000Z`).getUTCDay();
  return day !== 4 && day !== 5; // 4 = Thursday, 5 = Friday
}
