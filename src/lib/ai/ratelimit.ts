/**
 * In-process rate limiter for OpenRouter's free tier.
 *
 * Free-tier limits are account-wide (not per model): ~20 requests/minute and
 * ~50 requests/day on a free account. This process-local counter is a safety
 * net that keeps a burst of submissions from burning the daily budget in one
 * minute; the evaluation volume of a small team fits comfortably.
 *
 * Limits are env-overridable so paid accounts can raise them.
 */

const MINUTE_LIMIT = Number(process.env.AI_REQUESTS_PER_MINUTE ?? 20);
const DAILY_LIMIT = Number(process.env.AI_REQUESTS_PER_DAY ?? 48); // headroom below 50

export class RateLimitError extends Error {
  constructor(kind: "minute" | "day") {
    super(`AI rate limit exceeded (${kind === "minute" ? "20/min" : `${DAILY_LIMIT}/day`})`);
    this.name = "RateLimitError";
  }
}

const minuteWindow: number[] = [];
let dayKey = utcDayKey();
let dayCount = 0;

function utcDayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Throws RateLimitError if another request would exceed free-tier limits. */
export function checkRateLimit(): void {
  const now = Date.now();

  const today = utcDayKey();
  if (today !== dayKey) {
    dayKey = today;
    dayCount = 0;
  }
  if (dayCount >= DAILY_LIMIT) {
    throw new RateLimitError("day");
  }

  while (minuteWindow.length > 0 && now - minuteWindow[0] > 60_000) {
    minuteWindow.shift();
  }
  if (minuteWindow.length >= MINUTE_LIMIT) {
    throw new RateLimitError("minute");
  }

  minuteWindow.push(now);
  dayCount += 1;
}
