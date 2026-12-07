import { NextResponse } from "next/server";

import { generateChallengeForDate } from "@/lib/ai/challenge-generator";
import { isBriefingDay } from "@/lib/ai/radar";
import { challengeExistsForDate, createChallenge } from "@/lib/challenges/service";
import { config } from "@/lib/env";
import { addDaysUTC, todayUTC } from "@/lib/dates";

/**
 * Vercel Cron entry point (GET, once per day).
 * Idempotent: if a challenge already exists for tomorrow, this is a no-op.
 * Failures return 500 so the platform retries.
 */

function authorize(request: Request): boolean {
  if (config.devFallbacks) return true; // local testing convenience
  const secret = config.CRON_SECRET;
  if (!secret) return false;
  const header = request.headers.get("authorization") ?? "";
  return header === `Bearer ${secret}`;
}

export async function GET(request: Request) {
  if (!authorize(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const date = addDaysUTC(todayUTC(), 1);

  // Briefings publish Saturday–Wednesday: skip generation on Thu/Fri nights
  // (tomorrow would be Thursday or Friday).
  if (!isBriefingDay(date)) {
    return NextResponse.json({ status: "skipped", reason: "not a briefing day", date });
  }

  if (await challengeExistsForDate(date)) {
    return NextResponse.json({ status: "already-exists", date });
  }

  try {
    const generated = await generateChallengeForDate(date);
    await createChallenge(
      {
        title: generated.title,
        description: generated.description,
        category: generated.category,
        difficulty: generated.difficulty,
        readingMinutes: generated.readingMinutes,
        contentMd: generated.contentMd,
        keyLearningPoints: generated.keyLearningPoints,
        publishDate: date,
        status: "scheduled",
        questions: generated.questions,
      },
      "ai"
    );
    return NextResponse.json({ status: "created", date, title: generated.title });
  } catch (error) {
    console.error("cron generate-challenge failed", error);
    return NextResponse.json(
      { error: "Generation failed" },
      { status: 500 }
    );
  }
}
