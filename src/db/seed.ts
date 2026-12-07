/**
 * Seed the database with realistic data using the mock AI:
 * recent briefings on valid publishing days (Sat–Wed only), participants,
 * and submissions scored through the exact production pipeline.
 * Idempotent — safe to run repeatedly. `--reset` wipes demo data first.
 *
 * Run: pnpm db:seed [--reset]   (requires DATABASE_URL; works with mock AI)
 */

import "./load-env";

import { eq } from "drizzle-orm";

import { db } from "./index";
import { answers, challenges, participants, questions, submissions } from "./schema";
import { generateChallengeForDate } from "@/lib/ai/challenge-generator";
import { isBriefingDay } from "@/lib/ai/radar";
import { addDaysUTC, todayUTC } from "@/lib/dates";
import { scoreStoredSubmission } from "@/lib/submissions/service";

const SEED_USERS = [
  { id: "dev-alice", displayName: "Alice Chen" },
  { id: "dev-bob", displayName: "Bob Kumar" },
  { id: "dev-carol", displayName: "Carol Danvers" },
  { id: "dev-dave", displayName: "Dave Miller" },
  { id: "dev-erin", displayName: "Erin Sato" },
];

/** The N most recent briefing days strictly before `date` (Thu/Fri skipped). */
function recentBriefingDays(date: string, count: number): string[] {
  const days: string[] = [];
  let cursor = date;
  while (days.length < count) {
    cursor = addDaysUTC(cursor, -1);
    if (isBriefingDay(cursor)) days.push(cursor);
  }
  return days; // oldest first
}

/** Next upcoming briefing day strictly after `date`. */
function nextBriefingDay(date: string): string {
  let cursor = date;
  do {
    cursor = addDaysUTC(cursor, 1);
  } while (!isBriefingDay(cursor));
  return cursor;
}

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

  console.log(`  ✓ briefing ${date}: "${generated.title}" (${status})`);
  return challenge;
}

/** Picks objective selections (and short-answer text) per participant effort. */
function buildAnswer(question: typeof questions.$inferSelect, effort: number) {
  if (question.format === "short_answer") {
    return {
      responseText:
        "The mechanism is positional, so only the affected neighborhood changes; I'd also weigh the trade-off in how redistribution lands.",
      selectedOptions: null as number[] | null,
    };
  }
  const correct = question.correctIndices ?? [];
  const options = question.options ?? [];

  // effort 0..1: high effort mostly picks the full correct set; low effort
  // mixes in wrong options or misses correct ones.
  const selected: number[] = [];
  for (const index of correct) {
    if (Math.random() < 0.3 + effort * 0.8) selected.push(index);
  }
  const wrong = options.map((_, i) => i).filter((i) => !correct.includes(i));
  if (wrong.length > 0 && Math.random() > 0.35 + effort * 0.6) {
    selected.push(wrong[Math.floor(Math.random() * wrong.length)]);
  }
  const unique = [...new Set(selected.length > 0 ? selected : [correct[0] ?? 0])];

  return {
    responseText: unique.map((i) => options[i]).join("; "),
    selectedOptions: unique,
  };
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

  const effort = [0.9, 0.75, 0.6, 0.45, 0.25][participantIndex % 5];

  const [submission] = await db
    .insert(submissions)
    .values({ challengeId, participantId: userId, status: "evaluating" })
    .returning();

  await db.insert(answers).values(
    challengeQuestions.map((question) => ({
      submissionId: submission.id,
      questionId: question.id,
      ...buildAnswer(question, effort),
    }))
  );

  // Score through the exact production pipeline (deterministic for MC/multi).
  await scoreStoredSubmission(submission.id);

  const [row] = await db
    .select({ totalScore: submissions.totalScore })
    .from(submissions)
    .where(eq(submissions.id, submission.id));
  console.log(`    ✓ ${userId}: ${row?.totalScore ?? 0} pts (effort ${(effort * 100) | 0}%)`);
}

async function main() {
  const reset = process.argv.includes("--reset");

  if (reset) {
    console.log("Resetting demo data (briefings + submissions + streaks)…");
    // questions/answers/submissions cascade from challenges.
    await db.delete(challenges);
    await db.update(participants).set({ currentStreak: 0, longestStreak: 0 });
  }

  console.log("Seeding…");

  const existing = await db.query.challenges.findFirst();
  if (existing) {
    console.log("Briefings already exist — nothing to do.");
    return;
  }

  await db
    .insert(participants)
    .values(SEED_USERS.map((u) => ({ ...u })))
    .onConflictDoNothing();

  const today = todayUTC();
  const pastDays = recentBriefingDays(today, 3);

  for (const date of pastDays) {
    const challenge = await insertGeneratedChallenge(date, "published");
    const participantsToday = SEED_USERS.filter((_, i) => i < 4 || date === pastDays[2]);
    for (let i = 0; i < participantsToday.length; i++) {
      await createSubmission(challenge.id, participantsToday[i].id, i + date.length);
    }
  }

  // Today: only publish + accept submissions on valid briefing days.
  if (isBriefingDay(today)) {
    const todayChallenge = await insertGeneratedChallenge(today, "published");
    for (let i = 1; i < 3; i++) {
      await createSubmission(todayChallenge.id, SEED_USERS[i].id, i);
    }
  } else {
    console.log(`  • ${today} is a Thu/Fri break — no briefing today.`);
  }

  // The cron pre-generates the next briefing as scheduled.
  await insertGeneratedChallenge(nextBriefingDay(today), "scheduled");

  console.log("Seed complete.");
  process.exit(0);
}

main().catch(async (error) => {
  console.error(error);
  await db.$client.end();
  process.exit(1);
});
