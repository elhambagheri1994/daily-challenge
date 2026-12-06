/**
 * Seed the database with realistic data using the mock AI service:
 * 3 past published challenges + today's challenge, participants, and
 * evaluated submissions. Idempotent — safe to run repeatedly.
 *
 * Run: pnpm tsx src/db/seed.ts   (requires DATABASE_URL, works with mock AI)
 */

import "./load-env";

import { eq } from "drizzle-orm";

import { db } from "./index";
import { answers, challenges, participants, questions, submissions } from "./schema";
import { generateChallengeForDate } from "@/lib/ai/challenge-generator";
import { evaluateSubmission } from "@/lib/ai/evaluate";
import { addDaysUTC, todayUTC } from "@/lib/dates";

const SEED_USERS = [
  { id: "dev-alice", displayName: "Alice Chen" },
  { id: "dev-bob", displayName: "Bob Kumar" },
  { id: "dev-carol", displayName: "Carol Danvers" },
  { id: "dev-dave", displayName: "Dave Miller" },
  { id: "dev-erin", displayName: "Erin Sato" },
];

async function insertGeneratedChallenge(date: string, status: "published" | "scheduled") {
  const generated = await generateChallengeForDate(date);
  const [challenge] = await db
    .insert(challenges)
    .values({
      publishDate: date,
      title: generated.title,
      description: generated.description,
      category: generated.category,
      difficulty: generated.difficulty,
      readingMinutes: generated.readingMinutes,
      contentMd: generated.contentMd,
      keyLearningPoints: generated.keyLearningPoints,
      status,
      source: "ai",
    })
    .returning();

  await db.insert(questions).values(
    generated.questions.map((q, index) => ({
      challengeId: challenge.id,
      position: index,
      type: q.type,
      text: q.text,
      maxScore: q.maxScore,
      criteria: q.criteria,
      expectedConcepts: q.expectedConcepts,
      referenceAnswer: q.referenceAnswer,
    }))
  );

  console.log(`  ✓ challenge ${date}: "${generated.title}" (${status})`);
  return challenge;
}

async function createSubmission(
  challengeId: string,
  userId: string,
  participantIndex: number
) {
  const challengeQuestions = await db
    .select()
    .from(questions)
    .where(eq(questions.challengeId, challengeId));

  // Vary participation and effort to make the leaderboard interesting.
  const effort = [0.9, 0.75, 0.6, 0.45, 0.3][participantIndex % 5];
  const attempt = [
    "The core mechanism is that ownership is positional, so only the affected neighborhood changes. I'd also note the trade-off in how redistribution lands on neighbors.",
    "It works because the sort order maps to the ring positions; keys between the old and new owner move. Without virtual nodes the neighbor takes everything.",
    "The main idea is locality of the remapping. I think the expected concepts are covered: modulus, ring positions, and the 1/N movement.",
    "Restating the article: consistent hashing places nodes on a ring and only K/N keys move when a node joins or leaves.",
    "I am not sure but I think it is about hashing things onto a circle and modulo arithmetic distributing keys evenly.",
  ][participantIndex % 5];

  const [submission] = await db
    .insert(submissions)
    .values({ challengeId, participantId: userId, status: "evaluating" })
    .returning();

  const responseByQuestion = new Map(
    challengeQuestions.map((q, i) => [
      q.id,
      i % 2 === 0 ? attempt : `${attempt} (applying this to question ${q.position + 1} in our stack.)`,
    ])
  );

  await db.insert(answers).values(
    challengeQuestions.map((q) => ({
      submissionId: submission.id,
      questionId: q.id,
      responseText: responseByQuestion.get(q.id) ?? attempt,
    }))
  );

  const scored = await evaluateSubmission({
    seed: `${userId}:${challengeId}:${participantIndex}`,
    questions: challengeQuestions,
    answers: challengeQuestions.map((q) => ({
      questionId: q.id,
      responseText: responseByQuestion.get(q.id) ?? "",
    })),
  });

  // Simulate effort variance: scale the deterministic scores.
  const adjusted = scored.map((s) => {
    const max = challengeQuestions.find((q) => q.id === s.questionId)!.maxScore;
    return { ...s, score: Math.max(0, Math.min(max, Math.round(s.score * effort))) };
  });

  const now = new Date();
  for (const item of adjusted) {
    await db
      .update(answers)
      .set({ score: item.score, feedback: item.feedback, evaluatedAt: now })
      .where(eq(answers.submissionId, submission.id));
  }
  const totalScore = adjusted.reduce((sum, s) => sum + s.score, 0);
  await db
    .update(submissions)
    .set({ status: "evaluated", totalScore, evaluatedAt: now })
    .where(eq(submissions.id, submission.id));

  console.log(`    ✓ ${userId}: ${totalScore} pts`);
}

async function main() {
  const reset = process.argv.includes("--reset");

  if (reset) {
    console.log("Resetting demo data (challenges + submissions + streaks)…");
    // questions/answers/submissions cascade from challenges.
    await db.delete(challenges);
    await db
      .update(participants)
      .set({ currentStreak: 0, longestStreak: 0 });
  }

  console.log("Seeding…");

  // Idempotency: skip when seeded already (unless --reset was passed).
  const existing = await db.query.challenges.findFirst();
  if (existing) {
    console.log("Challenges already exist — nothing to do.");
    return;
  }

  await db
    .insert(participants)
    .values(SEED_USERS.map((u) => ({ ...u })))
    .onConflictDoNothing();

  const today = todayUTC();
  const pastDates = [3, 2, 1].map((n) => addDaysUTC(today, -n));

  for (const date of pastDates) {
    const challenge = await insertGeneratedChallenge(date, "published");
    // Everyone participates on older days except a couple of skips.
    const participantsToday = SEED_USERS.filter(
      (_, i) => i < 4 || date === pastDates[2]
    );
    for (let i = 0; i < participantsToday.length; i++) {
      await createSubmission(challenge.id, participantsToday[i].id, i + date.length);
    }
  }

  const todayChallenge = await insertGeneratedChallenge(today, "published");
  // A couple of people already submitted today.
  for (let i = 1; i < 3; i++) {
    await createSubmission(todayChallenge.id, SEED_USERS[i].id, i);
  }

  // Tomorrow's challenge is pre-generated and scheduled, as the cron would do.
  await insertGeneratedChallenge(addDaysUTC(today, 1), "scheduled");

  console.log("Seed complete.");
  process.exit(0);
}

main().catch(async (error) => {
  console.error(error);
  await db.$client.end();
  process.exit(1);
});
