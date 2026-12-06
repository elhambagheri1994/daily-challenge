/**
 * All date logic in the app works on UTC calendar days.
 * A challenge "belongs" to the UTC date in `challenges.publish_date`,
 * and submissions close at 23:59:59.999 UTC of that date.
 */

/** Today's UTC date as `YYYY-MM-DD`. */
export function todayUTC(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Date N days from a `YYYY-MM-DD` string (negative for past). */
export function addDaysUTC(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** The moment submissions close for a challenge published on `date`. */
export function deadlineFor(date: string): Date {
  return new Date(`${date}T23:59:59.999Z`);
}

/** Whether submissions are still open for a challenge published on `date`. */
export function isSubmissionOpen(date: string): boolean {
  return Date.now() <= deadlineFor(date).getTime();
}

/** Whether a challenge's day has ended (results may be shown). */
export function isDayEnded(date: string): boolean {
  return Date.now() > deadlineFor(date).getTime();
}

/** Inclusive [start, end] UTC dates of the ISO week (Mon–Sun) containing `date`. */
export function isoWeekRange(date: string): { start: string; end: string } {
  const d = new Date(`${date}T00:00:00.000Z`);
  const day = d.getUTCDay(); // 0 = Sunday
  const shiftToMonday = day === 0 ? -6 : 1 - day;
  const start = addDaysUTC(date, shiftToMonday);
  const end = addDaysUTC(start, 6);
  return { start, end };
}

/** Human-readable date, e.g. "Dec 6, 2026". */
export function formatDate(date: string | Date): string {
  const d = typeof date === "string" ? new Date(`${date}T00:00:00.000Z`) : date;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Guards dynamic route params: strict `YYYY-MM-DD`. */
export function isValidDateParam(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`));
}
