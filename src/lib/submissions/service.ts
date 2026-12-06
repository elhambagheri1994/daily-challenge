import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";

import { db } from "@/db";
import {
  answers,
  challenges,
  participants,
  questions,
  submissions,
  type Answer,
  type Challenge,
  type Question,
} from "@/db/schema";
import { evaluateSubmission } from "@/lib/ai/evaluate";
import { capture } from "@/lib/analytics/server";
import { analyticsEvents } from "@/lib/analytics/events";
import { addDaysUTC, isSubmissionOpen } from "@/lib/dates";

/**
 * Submission + evaluation flow. Scoring and ranking live here and in the
 * leaderboard queries — never in the client.
 */

export class SubmissionError extends Error {}

export type SubmitResult = {
  submissionId: string;
  status: "evaluated" | "failed";
  totalScore?: number;
};

export async function submitAnswers(input: {
  userId: string;
  challenge: Challenge;
  answers: { questionId: string; responseText: string }[];
}): Promise<SubmitResult> {
  const { userId, challenge } = input;

  if (!isSubmissionOpen(challenge.publishDate)) {
    throw new SubmissionError("Submissions for this challenge are closed.");
  }

  const challengeQuestions = await db
    .select()
    .from(questions)
    .where(eq(questions.challengeId, challenge.id));

  const validQuestionIds = new Set(challengeQuestions.map((q) => q.id));
  if (input.answers.length === 0) {
    throw new SubmissionError("No answers provided.");
  }
  for (const answer of input.answers) {
    if (!validQuestionIds.has(answer.questionId)) {
      throw new SubmissionError("Unknown question in submission.");
    }
    if (answer.responseText.trim().length < 2) {
      throw new SubmissionError("Answers must not be empty.");
    }
  }

  const existing = await db.query.submissions.findFirst({
    where: and(eq(submissions.challengeId, challenge.id), eq(submissions.participantId, userId)),
  });
  if (existing) {
    throw new SubmissionError("You have already submitted answers for this challenge.");
  }

  // 1. Persist the submission immediately so a crash mid-evaluation never
  //    loses the participant's answers.
  const submissionId = await db.transaction(async (tx) => {
    const [submission] = await tx
      .insert(submissions)
      .values({ challengeId: challenge.id, participantId: userId, status: "evaluating" })
      .returning();

    await tx.insert(answers).values(
      input.answers.map((a) => ({
        submissionId: submission.id,
        questionId: a.questionId,
        responseText: a.responseText,
      }))
    );

    return submission.id;
  });

  capture({
    event: analyticsEvents.answerSubmitted,
    distinctId: userId,
    properties: { challengeId: challenge.id, answerCount: input.answers.length },
  });

  // 2. Evaluate (AI call happens outside the insert transaction).
  try {
    const scored = await evaluateSubmission({
      seed: `${userId}:${challenge.id}`,
      questions: challengeQuestions,
      answers: input.answers,
    });
    await persistEvaluation(submissionId, challenge, userId, challengeQuestions, scored);
    return { submissionId, status: "evaluated", totalScore: sumScores(scored) };
  } catch (error) {
    console.error("Evaluation failed", error);
    await db
      .update(submissions)
      .set({ status: "failed" })
      .where(eq(submissions.id, submissionId));
    return { submissionId, status: "failed" };
  }
}

function sumScores(scored: { score: number }[]): number {
  return scored.reduce((sum, s) => sum + s.score, 0);
}

async function persistEvaluation(
  submissionId: string,
  challenge: Challenge,
  userId: string,
  challengeQuestions: Question[],
  scored: { questionId: string; score: number; feedback: string }[]
): Promise<void> {
  const maxByQuestion = new Map(challengeQuestions.map((q) => [q.id, q.maxScore]));
  const complete = new Set(scored.map((s) => s.questionId)).size === challengeQuestions.length;
  if (!complete) {
    throw new Error("Evaluation did not cover every question");
  }

  const now = new Date();
  await db.transaction(async (tx) => {
    for (const item of scored) {
      await tx
        .update(answers)
        .set({ score: item.score, feedback: item.feedback, evaluatedAt: now })
        .where(
          and(eq(answers.submissionId, submissionId), eq(answers.questionId, item.questionId))
        );
    }

    await tx
      .update(submissions)
      .set({
        status: "evaluated",
        totalScore: sumScores(scored),
        evaluatedAt: now,
      })
      .where(eq(submissions.id, submissionId));

    await updateStreak(tx, userId, challenge.publishDate);
  });

  capture({
    event: analyticsEvents.evaluationCompleted,
    distinctId: userId,
    properties: {
      challengeId: challenge.id,
      totalScore: sumScores(scored),
      maxScore: [...maxByQuestion.values()].reduce((a, b) => a + b, 0),
    },
  });
  capture({
    event: analyticsEvents.challengeCompleted,
    distinctId: userId,
    properties: { challengeId: challenge.id },
  });
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Display-only streaks (not part of ranking): consecutive UTC challenge days. */
async function updateStreak(tx: Tx, userId: string, publishDate: string): Promise<void> {
  const participant = await tx.query.participants.findFirst({
    where: eq(participants.id, userId),
  });
  if (!participant) return;

  const previous = await tx
    .select({ publishDate: challenges.publishDate })
    .from(submissions)
    .innerJoin(challenges, eq(submissions.challengeId, challenges.id))
    .where(
      and(
        eq(submissions.participantId, userId),
        eq(submissions.status, "evaluated"),
        sql`${challenges.publishDate} < ${publishDate}`
      )
    )
    .orderBy(desc(challenges.publishDate))
    .limit(1);

  const previousDate = previous[0]?.publishDate;
  const currentStreak =
    previousDate === addDaysUTC(publishDate, -1) ? participant.currentStreak + 1 : 1;

  await tx
    .update(participants)
    .set({
      currentStreak: currentStreak,
      longestStreak: Math.max(participant.longestStreak, currentStreak),
      updatedAt: new Date(),
    })
    .where(eq(participants.id, userId));
}

// ---------------------------------------------------------------------------
// Read helpers
// ---------------------------------------------------------------------------

export async function getUserSubmission(challengeId: string, userId: string) {
  return (
    (await db.query.submissions.findFirst({
      where: and(eq(submissions.challengeId, challengeId), eq(submissions.participantId, userId)),
      with: {
        answers: true,
      },
    })) ?? null
  );
}

export type ResultRow = {
  rank: number;
  displayName: string;
  userId: string;
  totalScore: number;
  maxScore: number;
  status: "evaluated" | "failed" | "evaluating";
  submittedAt: Date;
};

/** Public per-challenge results, ranked by the same deterministic rules. */
export async function getChallengeResults(challengeId: string): Promise<ResultRow[]> {
  const totalScore = sql<number>`coalesce(sum(${answers.score}), 0)::int`;
  const maxScore = sql<number>`coalesce(sum(${questions.maxScore}), 0)::int`;

  const rows = await db
    .select({
      userId: submissions.participantId,
      displayName: participants.displayName,
      status: submissions.status,
      submittedAt: submissions.submittedAt,
      totalScore,
      maxScore,
    })
    .from(submissions)
    .innerJoin(participants, eq(submissions.participantId, participants.id))
    .innerJoin(questions, eq(questions.challengeId, submissions.challengeId))
    .leftJoin(
      answers,
      and(eq(answers.submissionId, submissions.id), eq(answers.questionId, questions.id))
    )
    .where(eq(submissions.challengeId, challengeId))
    .groupBy(submissions.id, participants.displayName, submissions.participantId)
    .orderBy(
      desc(sql`case when ${submissions.status} = 'evaluated' then 1 else 0 end`),
      desc(totalScore),
      asc(submissions.submittedAt),
      asc(submissions.participantId)
    );

  return rows.map((row, index) => ({
    rank: index + 1,
    displayName: row.displayName,
    userId: row.userId,
    totalScore: row.totalScore,
    maxScore: row.maxScore,
    status: row.status,
    submittedAt: row.submittedAt,
  }));
}

/** Public evaluation feedback per participant for a challenge results page. */
export async function getChallengeFeedback(challengeId: string) {
  return db
    .select({
      submissionId: answers.submissionId,
      questionPosition: questions.position,
      questionText: questions.text,
      maxScore: questions.maxScore,
      score: answers.score,
      feedback: answers.feedback,
    })
    .from(answers)
    .innerJoin(submissions, eq(answers.submissionId, submissions.id))
    .innerJoin(questions, eq(answers.questionId, questions.id))
    .where(eq(submissions.challengeId, challengeId))
    .orderBy(asc(answers.submissionId), asc(questions.position));
}

export async function getSubmissionAnswersWithQuestions(submissionId: string) {
  return db
    .select({
      answer: answers,
      question: questions,
    })
    .from(answers)
    .innerJoin(questions, eq(answers.questionId, questions.id))
    .where(eq(answers.submissionId, submissionId))
    .orderBy(questions.position);
}

export type ProfileStats = {
  totalScore: number;
  completed: number;
  averageScore: number;
  currentStreak: number;
  longestStreak: number;
};

export async function getProfileStats(userId: string): Promise<ProfileStats> {
  const [row] = await db
    .select({
      totalScore: sql<number>`coalesce(sum(${submissions.totalScore}), 0)::int`,
      completed: sql<number>`count(*)::int`,
    })
    .from(submissions)
    .where(and(eq(submissions.participantId, userId), eq(submissions.status, "evaluated")));

  const completed = row?.completed ?? 0;
  const totalScore = row?.totalScore ?? 0;

  const participant = await db.query.participants.findFirst({
    where: eq(participants.id, userId),
  });

  return {
    totalScore,
    completed,
    averageScore: completed > 0 ? Math.round(totalScore / completed) : 0,
    currentStreak: participant?.currentStreak ?? 0,
    longestStreak: participant?.longestStreak ?? 0,
  };
}

export async function getProfileHistory(userId: string) {
  return db
    .select({
      submission: submissions,
      challenge: challenges,
    })
    .from(submissions)
    .innerJoin(challenges, eq(submissions.challengeId, challenges.id))
    .where(eq(submissions.participantId, userId))
    .orderBy(desc(challenges.publishDate))
    .limit(90);
}

/** Participant's rank in the all-time leaderboard (0 = unranked). */
export async function getUserAllTimeRank(userId: string): Promise<number> {
  const [row] = await db
    .select({
      totalScore: sql<number>`coalesce(sum(${submissions.totalScore}), 0)::int`,
      completed: sql<number>`count(*)::int`,
      earliest: sql<Date>`min(${submissions.submittedAt})`,
    })
    .from(submissions)
    .where(and(eq(submissions.participantId, userId), eq(submissions.status, "evaluated")));

  if (!row || row.completed === 0) return 0;

  const totals = sql<number>`coalesce(sum(${submissions.totalScore}), 0)::int`;
  const completed = sql<number>`count(*)::int`;
  const earliest = sql<Date>`min(${submissions.submittedAt})`;

  const [ahead] = await db
    .select({ value: sql<number>`count(*)::int` })
    .from(submissions)
    .where(eq(submissions.status, "evaluated"))
    .groupBy(submissions.participantId)
    .having(
      sql`${totals} > ${row.totalScore} or (${totals} = ${row.totalScore} and ${completed} > ${row.completed}) or (${totals} = ${row.totalScore} and ${completed} = ${row.completed} and ${earliest} < ${row.earliest})`
    );

  return (ahead?.value ?? 0) + 1;
}

/** Retry evaluation for a failed submission (admin action). */
export async function retryFailedEvaluation(submissionId: string): Promise<void> {
  const submission = await db.query.submissions.findFirst({
    where: eq(submissions.id, submissionId),
  });
  if (!submission || submission.status !== "failed") {
    throw new SubmissionError("Submission is not in a failed state.");
  }

  const challenge = await db.query.challenges.findFirst({
    where: eq(challenges.id, submission.challengeId),
  });
  if (!challenge) throw new SubmissionError("Challenge not found.");

  const challengeQuestions = await db
    .select()
    .from(questions)
    .where(eq(questions.challengeId, challenge.id));

  const submissionAnswers = await db
    .select()
    .from(answers)
    .where(eq(answers.submissionId, submissionId));

  await db
    .update(submissions)
    .set({ status: "evaluating" })
    .where(eq(submissions.id, submissionId));

  try {
    const scored = await evaluateSubmission({
      seed: `${submission.participantId}:${challenge.id}`,
      questions: challengeQuestions,
      answers: submissionAnswers.map((a) => ({
        questionId: a.questionId,
        responseText: a.responseText,
      })),
    });
    await persistEvaluation(
      submissionId,
      challenge,
      submission.participantId,
      challengeQuestions,
      scored
    );
  } catch (error) {
    await db
      .update(submissions)
      .set({ status: "failed" })
      .where(eq(submissions.id, submissionId));
    throw error;
  }
}

export async function getFailedSubmissionCount(challengeId: string): Promise<number> {
  const [row] = await db
    .select({ value: sql<number>`count(*)::int` })
    .from(submissions)
    .where(and(eq(submissions.challengeId, challengeId), eq(submissions.status, "failed")));
  return row?.value ?? 0;
}

export async function getSubmissionsByIds(ids: string[]) {
  if (ids.length === 0) return [];
  return db.select().from(submissions).where(inArray(submissions.id, ids));
}

/** Total achievable points per challenge (for display in lists). */
export async function getMaxScoresForChallenges(
  challengeIds: string[]
): Promise<Map<string, number>> {
  if (challengeIds.length === 0) return new Map();
  const rows = await db
    .select({
      challengeId: questions.challengeId,
      maxTotal: sql<number>`coalesce(sum(${questions.maxScore}), 0)::int`,
    })
    .from(questions)
    .where(inArray(questions.challengeId, challengeIds))
    .groupBy(questions.challengeId);
  return new Map(rows.map((r) => [r.challengeId, r.maxTotal]));
}

export type AnswerWithQuestion = { answer: Answer; question: Question };
