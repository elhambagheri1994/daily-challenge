import { and, asc, count, desc, eq, gte, lt, lte, sql } from "drizzle-orm";

import { db } from "@/db";
import { challenges, questions, submissions, type Challenge, type Question } from "@/db/schema";
import { todayUTC } from "@/lib/dates";

/**
 * Challenge lifecycle is date-driven: the cron inserts tomorrow's challenge as
 * `scheduled`, and any read path that needs today's challenge first promotes
 * `scheduled` rows whose date has arrived. No second cron, no clock drift.
 */

/** Flips scheduled → published for challenges whose publish date has arrived. */
export async function ensurePublishedChallenges(): Promise<void> {
  await db
    .update(challenges)
    .set({ status: "published", updatedAt: new Date() })
    .where(
      and(
        eq(challenges.status, "scheduled"),
        lte(challenges.publishDate, todayUTC())
      )
    );
}

export async function getPublishedChallengeByDate(date: string): Promise<Challenge | null> {
  await ensurePublishedChallenges();
  return (
    (await db.query.challenges.findFirst({
      where: and(eq(challenges.publishDate, date), eq(challenges.status, "published")),
    })) ?? null
  );
}

/** Most recent published briefing (used when today has none, e.g. Thu/Fri). */
export async function getLatestPublishedChallenge(): Promise<Challenge | null> {
  await ensurePublishedChallenges();
  return (
    (await db.query.challenges.findFirst({
      where: eq(challenges.status, "published"),
      orderBy: [desc(challenges.publishDate)],
    })) ?? null
  );
}

export async function getChallengeQuestions(challengeId: string): Promise<Question[]> {
  return db
    .select()
    .from(questions)
    .where(eq(questions.challengeId, challengeId))
    .orderBy(asc(questions.position));
}

export async function getChallengeById(id: string): Promise<Challenge | null> {
  return (await db.query.challenges.findFirst({ where: eq(challenges.id, id) })) ?? null;
}

export type HistoryItem = Challenge & { participantCount: number };

/** Past published challenges, newest first, with participant counts. */
export async function listChallengeHistory(limit = 60): Promise<HistoryItem[]> {
  await ensurePublishedChallenges();
  const today = todayUTC();

  const rows = await db
    .select({
      challenge: challenges,
      participantCount: sql<number>`count(distinct ${submissions.id})::int`,
    })
    .from(challenges)
    .leftJoin(submissions, eq(submissions.challengeId, challenges.id))
    .where(and(eq(challenges.status, "published"), lt(challenges.publishDate, today)))
    .groupBy(challenges.id)
    .orderBy(desc(challenges.publishDate))
    .limit(limit);

  return rows.map((r) => ({ ...r.challenge, participantCount: r.participantCount }));
}

/** Distinct participants across all published challenges (for stats). */
export async function countTotalParticipants(): Promise<number> {
  const [row] = await db
    .select({ value: sql<number>`count(distinct ${submissions.participantId})::int` })
    .from(submissions);
  return row?.value ?? 0;
}

// ---------------------------------------------------------------------------
// Admin-facing mutations
// ---------------------------------------------------------------------------

export type ChallengeInput = {
  title: string;
  description: string;
  category: string;
  difficulty: Challenge["difficulty"];
  readingMinutes: number;
  contentMd: string;
  keyLearningPoints: string[];
  publishDate: string;
  status: "draft" | "scheduled" | "published";
  questions: {
    type: Question["type"];
    format: Question["format"];
    text: string;
    maxScore: number;
    criteria: string;
    expectedConcepts: string[];
    referenceAnswer: string | null;
    /** Objective formats: option texts and the indices of the correct one(s). */
    options: string[] | null;
    correctIndices: number[] | null;
  }[];
};

export async function createChallenge(
  input: ChallengeInput,
  source: Challenge["source"]
): Promise<Challenge> {
  return db.transaction(async (tx) => {
    const [challenge] = await tx
      .insert(challenges)
      .values({
        publishDate: input.publishDate,
        title: input.title,
        description: input.description,
        category: input.category,
        difficulty: input.difficulty,
        readingMinutes: input.readingMinutes,
        contentMd: input.contentMd,
        keyLearningPoints: input.keyLearningPoints,
        status: input.status,
        source,
      })
      .returning();

    await tx.insert(questions).values(
      input.questions.map((q, index) => ({
        challengeId: challenge.id,
        position: index,
        type: q.type,
        format: q.format,
        text: q.text,
        maxScore: q.maxScore,
        criteria: q.criteria,
        expectedConcepts: q.expectedConcepts,
        referenceAnswer: q.referenceAnswer,
        options: q.options,
        correctIndices: q.correctIndices,
      }))
    );

    return challenge;
  });
}

export async function updateChallenge(
  id: string,
  input: ChallengeInput
): Promise<Challenge | null> {
  return db.transaction(async (tx) => {
    const [challenge] = await tx
      .update(challenges)
      .set({
        publishDate: input.publishDate,
        title: input.title,
        description: input.description,
        category: input.category,
        difficulty: input.difficulty,
        readingMinutes: input.readingMinutes,
        contentMd: input.contentMd,
        keyLearningPoints: input.keyLearningPoints,
        status: input.status,
        updatedAt: new Date(),
      })
      .where(eq(challenges.id, id))
      .returning();

    if (challenge) {
      // Questions are fully owned by this form — replace them wholesale.
      await tx.delete(questions).where(eq(questions.challengeId, id));
      await tx.insert(questions).values(
        input.questions.map((q, index) => ({
          challengeId: id,
          position: index,
          type: q.type,
          format: q.format,
          text: q.text,
          maxScore: q.maxScore,
          criteria: q.criteria,
          expectedConcepts: q.expectedConcepts,
          referenceAnswer: q.referenceAnswer,
          options: q.options,
          correctIndices: q.correctIndices,
        }))
      );
    }

    return challenge ?? null;
  });
}

export async function setChallengeStatus(
  id: string,
  status: Challenge["status"]
): Promise<void> {
  await db
    .update(challenges)
    .set({ status, updatedAt: new Date() })
    .where(eq(challenges.id, id));
}

export async function listAllChallengesForAdmin(): Promise<
  (Challenge & { participantCount: number })[]
> {
  const rows = await db
    .select({
      challenge: challenges,
      participantCount: sql<number>`count(distinct ${submissions.id})::int`,
    })
    .from(challenges)
    .leftJoin(submissions, eq(submissions.challengeId, challenges.id))
    .groupBy(challenges.id)
    .orderBy(desc(challenges.publishDate))
    .limit(120);

  return rows.map((r) => ({ ...r.challenge, participantCount: r.participantCount }));
}

export type AdminStats = {
  publishedCount: number;
  scheduledCount: number;
  draftCount: number;
  submissionCount: number;
  evaluatedCount: number;
  failedCount: number;
  averageScorePercent: number | null;
};

export async function getAdminStats(): Promise<AdminStats> {
  const [challengeStats] = await db
    .select({
      published: sql<number>`count(*) filter (where ${challenges.status} = 'published')::int`,
      scheduled: sql<number>`count(*) filter (where ${challenges.status} = 'scheduled')::int`,
      drafts: sql<number>`count(*) filter (where ${challenges.status} in ('draft', 'unpublished'))::int`,
    })
    .from(challenges);

  const [submissionStats] = await db
    .select({
      total: count(),
      evaluated: sql<number>`count(*) filter (where ${submissions.status} = 'evaluated')::int`,
      failed: sql<number>`count(*) filter (where ${submissions.status} = 'failed')::int`,
      avgPercent: sql<
        number | null
      >`avg(case when ${submissions.totalScore} is not null then ${submissions.totalScore}::float / nullif(q.max_total, 0) * 100 end)`,
    })
    .from(submissions)
    .leftJoin(
      db
        .select({
          submissionId: submissions.id,
          maxTotal: sql<number>`coalesce(sum(${questions.maxScore}), 0)::int`.as("max_total"),
        })
        .from(questions)
        .innerJoin(submissions, eq(submissions.challengeId, questions.challengeId))
        .groupBy(submissions.id)
        .as("q"),
      eq(sql`q.id`, submissions.id)
    );

  return {
    publishedCount: challengeStats?.published ?? 0,
    scheduledCount: challengeStats?.scheduled ?? 0,
    draftCount: challengeStats?.drafts ?? 0,
    submissionCount: Number(submissionStats?.total ?? 0),
    evaluatedCount: submissionStats?.evaluated ?? 0,
    failedCount: submissionStats?.failed ?? 0,
    averageScorePercent:
      submissionStats?.avgPercent != null ? Math.round(Number(submissionStats.avgPercent)) : null,
  };
}

/** Whether a challenge already exists on the given date (cron idempotency). */
export async function challengeExistsForDate(date: string): Promise<boolean> {
  const existing = await db.query.challenges.findFirst({
    where: eq(challenges.publishDate, date),
  });
  return Boolean(existing);
}

export async function countPublishedChallengesSince(date: string): Promise<number> {
  const [row] = await db
    .select({ value: count() })
    .from(challenges)
    .where(and(eq(challenges.status, "published"), gte(challenges.publishDate, date)));
  return Number(row?.value ?? 0);
}
