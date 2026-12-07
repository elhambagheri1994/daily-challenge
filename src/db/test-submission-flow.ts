/**
 * End-to-end flow test: submit a perfect quiz answer set for today's
 * briefing as a test participant and verify deterministic objective scoring.
 * Cleans up its own submission afterward so it can run repeatedly.
 */
import "./load-env";

import { and, eq } from "drizzle-orm";

import { db } from "./index";
import { answers, participants, questions, submissions } from "./schema";
import { getPublishedChallengeByDate } from "@/lib/challenges/service";
import { submitAnswers } from "@/lib/submissions/service";
import { todayUTC } from "@/lib/dates";

const TEST_USER = { id: "dev-test", displayName: "Test Runner" };

async function main() {
  await db.insert(participants).values(TEST_USER).onConflictDoNothing();

  const challenge = await getPublishedChallengeByDate(todayUTC());
  if (!challenge) throw new Error("No published challenge today — run the seed first.");

  const existing = await db.query.submissions.findFirst({
    where: and(
      eq(submissions.participantId, TEST_USER.id),
      eq(submissions.challengeId, challenge.id)
    ),
  });
  if (existing) {
    await db.delete(submissions).where(eq(submissions.id, existing.id));
    console.log("(removed previous test submission)");
  }

  const qs = await db.select().from(questions).where(eq(questions.challengeId, challenge.id));
  const maxTotal = qs.reduce((sum, q) => sum + q.maxScore, 0);
  console.log(`today: "${challenge.title}" — ${qs.length} questions, ${maxTotal} max points`);

  // Perfect run: pick exactly the correct options.
  const result = await submitAnswers({
    userId: TEST_USER.id,
    challenge,
    answers: qs.map((q) => ({
      questionId: q.id,
      selectedOptions: q.correctIndices ?? [],
      responseText: undefined,
    })),
  });
  console.log("perfect run →", result);

  const rows = await db.select().from(answers).where(eq(answers.submissionId, result.submissionId));
  for (const row of rows) {
    console.log(`  q ${row.questionId.slice(0, 8)}: ${row.score} pts — ${row.feedback?.slice(0, 80)}…`);
  }

  // Also verify an "all wrong" run via a second test user.
  await db.insert(participants).values({ id: "dev-test2", displayName: "Test Runner 2" }).onConflictDoNothing();
  const wrong = await submitAnswers({
    userId: "dev-test2",
    challenge,
    answers: qs.map((q) => {
      const all = (q.options ?? []).map((_, i) => i);
      const wrongOnes = all.filter((i) => !(q.correctIndices ?? []).includes(i));
      return { questionId: q.id, selectedOptions: wrongOnes.length ? [wrongOnes[0]] : all.slice(0, 1) };
    }),
  });
  console.log("all-wrong run →", wrong);

  const pass =
    result.status === "evaluated" &&
    result.totalScore === maxTotal &&
    wrong.status === "evaluated" &&
    wrong.totalScore === 0;
  console.log(pass ? "PASS ✓ (perfect=max, wrong=0)" : "FAIL ✗");
  process.exit(pass ? 0 : 1);
}

main().catch(async (error) => {
  console.error(error);
  await db.$client.end();
  process.exit(1);
});
