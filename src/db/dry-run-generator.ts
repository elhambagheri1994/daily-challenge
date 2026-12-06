/**
 * Dry-run the curriculum generator inside a rolled-back transaction so no
 * data is written. Prints which lesson gets picked and verifies the flow.
 */
import "./load-env";

import { db } from "./index";

async function main() {
  await db.transaction(async (tx) => {
    const { generateChallengeForDate } = await import("@/lib/ai/challenge-generator");
    const generated = await generateChallengeForDate("2026-12-07");
    console.log("picked lesson:", generated.title);
    console.log("category:", generated.category);
    console.log("difficulty:", generated.difficulty, "| reading:", generated.readingMinutes, "min");
    console.log("key points:", generated.keyLearningPoints.length);
    console.log("questions:", generated.questions.map((q) => q.type).join(", "));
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
