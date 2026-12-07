/**
 * Dry-run the briefing generator inside a rolled-back transaction so no data
 * is written. Prints what would be generated.
 */
import "./load-env";

import { db } from "./index";

async function main() {
  await db.transaction(async () => {
    const { generateChallengeForDate } = await import("@/lib/ai/challenge-generator");
    const generated = await generateChallengeForDate(new Date().toISOString().slice(0, 10));
    console.log("title:", generated.title);
    console.log("category:", generated.category);
    console.log("difficulty:", generated.difficulty, "| reading:", generated.readingMinutes, "min");
    console.log("key points:", generated.keyLearningPoints.length);
    console.log(
      "questions:",
      generated.questions.map((q) => `${q.format}(${q.maxScore}pts)`).join(", ")
    );
    console.log("content length:", generated.contentMd.length, "chars");
    throw new Error("ROLLBACK — dry run only");
  });
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    if (error.message === "ROLLBACK — dry run only") {
      console.log("(rolled back — nothing written)");
      process.exit(0);
    }
    console.error(error);
    process.exit(1);
  });
