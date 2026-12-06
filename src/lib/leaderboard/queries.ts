import { and, asc, desc, eq, gte, lte, sql } from "drizzle-orm";

import { db } from "@/db";
import { challenges, participants, submissions } from "@/db/schema";
import { isoWeekRange, todayUTC } from "@/lib/dates";

/**
 * Ranking is owned by SQL, never the frontend.
 * Deterministic order:
 *   1. higher total score
 *   2. more completed challenges
 *   3. earlier successful submission (first submit of the range)
 *   4. participant id — guarantees a total, stable ordering.
 */

export type LeaderboardRange = "daily" | "weekly" | "all-time";

export type LeaderboardEntry = {
  rank: number;
  userId: string;
  displayName: string;
  totalScore: number;
  completed: number;
  averageScore: number;
  earliestSubmission: string;
};

export async function getLeaderboard(
  range: LeaderboardRange,
  date = todayUTC()
): Promise<LeaderboardEntry[]> {
  const conditions = [eq(submissions.status, "evaluated")];

  if (range === "daily") {
    conditions.push(eq(challenges.publishDate, date));
  } else if (range === "weekly") {
    const { start, end } = isoWeekRange(date);
    conditions.push(gte(challenges.publishDate, start), lte(challenges.publishDate, end));
  }

  const totalScore = sql<number>`coalesce(sum(${submissions.totalScore}), 0)::int`;
  const completed = sql<number>`count(*)::int`;
  const earliest = sql<Date>`min(${submissions.submittedAt})`;

  const rows = await db
    .select({
      userId: participants.id,
      displayName: participants.displayName,
      totalScore,
      completed,
      earliest,
    })
    .from(submissions)
    .innerJoin(participants, eq(submissions.participantId, participants.id))
    .innerJoin(challenges, eq(submissions.challengeId, challenges.id))
    .where(and(...conditions))
    .groupBy(participants.id, participants.displayName)
    .orderBy(desc(totalScore), desc(completed), asc(earliest), asc(participants.id));

  return rows.map((row, index) => ({
    rank: index + 1,
    userId: row.userId,
    displayName: row.displayName,
    totalScore: row.totalScore,
    completed: row.completed,
    averageScore: row.completed > 0 ? Math.round(row.totalScore / row.completed) : 0,
    earliestSubmission: new Date(row.earliest).toISOString(),
  }));
}
