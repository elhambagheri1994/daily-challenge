"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireAdmin } from "@/lib/auth/guards";
import { generateChallengeForDate } from "@/lib/ai/challenge-generator";
import { addDaysUTC, isValidDateParam, todayUTC } from "@/lib/dates";
import {
  challengeExistsForDate,
  createChallenge,
  setChallengeStatus,
  updateChallenge,
  type ChallengeInput,
} from "@/lib/challenges/service";
import { retryFailedSubmission } from "@/lib/submissions/service";
import { capture } from "@/lib/analytics/server";
import { logEvent } from "@/lib/analytics/logger";
import { analyticsEvents } from "@/lib/analytics/events";

/**
 * Admin mutations. Every action re-checks the role server-side (guards.ts) —
 * layout gating alone is never trusted.
 */

const questionInputSchema = z
  .object({
    type: z.enum(["conceptual", "application", "critical_thinking", "problem_solving"]),
    format: z.enum(["multiple_choice", "multi_select", "short_answer"]),
    text: z.string().min(10),
    maxScore: z.coerce.number().int().min(1).max(50),
    criteria: z.string().min(10),
    expectedConcepts: z.array(z.string().min(1)).min(1),
    referenceAnswer: z.string().nullable(),
    options: z.array(z.string().min(1)).nullable(),
    correctIndices: z.array(z.number().int()).nullable(),
  })
  .superRefine((q, ctx) => {
    if (q.format === "short_answer") return;
    const optionCount = q.options?.length ?? 0;
    const correct = q.correctIndices ?? [];
    if (optionCount < 2) {
      ctx.addIssue({ code: "custom", message: "Objective questions need at least 2 options." });
    }
    if (correct.some((i) => i < 0 || i >= optionCount)) {
      ctx.addIssue({ code: "custom", message: "Correct index out of range." });
    }
    if (q.format === "multiple_choice" && correct.length !== 1) {
      ctx.addIssue({ code: "custom", message: "Single-choice needs exactly 1 correct option." });
    }
    if (q.format === "multi_select" && correct.length < 2) {
      ctx.addIssue({ code: "custom", message: "Multi-select needs at least 2 correct options." });
    }
  });

const challengeFormSchema = z.object({
  title: z.string().min(5).max(200),
  description: z.string().min(20).max(500),
  category: z.string().min(2).max(80),
  difficulty: z.enum(["easy", "medium", "hard"]),
  readingMinutes: z.coerce.number().int().min(1).max(60),
  publishDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  contentMd: z.string().min(100),
  keyLearningPoints: z.array(z.string().min(3)).min(1),
  questions: z.array(questionInputSchema).min(1).max(8),
});

export type ChallengeFormState = { status: "idle" | "error"; message?: string };

function parseForm(formData: FormData): ChallengeInput | { error: string } {
  const raw = {
    title: formData.get("title"),
    description: formData.get("description"),
    category: formData.get("category"),
    difficulty: formData.get("difficulty"),
    readingMinutes: formData.get("readingMinutes"),
    publishDate: formData.get("publishDate"),
    contentMd: formData.get("contentMd"),
  };

  const keyLearningPoints = String(formData.get("keyLearningPoints") ?? "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);

  const questionsRaw = String(formData.get("questionsJson") ?? "[]");
  let questionsJson: unknown;
  try {
    questionsJson = JSON.parse(questionsRaw);
  } catch {
    return { error: "Questions payload is not valid JSON." };
  }

  const parsed = challengeFormSchema.safeParse({
    ...raw,
    keyLearningPoints,
    questions: questionsJson,
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { error: `${issue.path.join(".")}: ${issue.message}` };
  }

  const data = parsed.data;
  return {
    title: data.title,
    description: data.description,
    category: data.category,
    difficulty: data.difficulty,
    readingMinutes: data.readingMinutes,
    contentMd: data.contentMd,
    keyLearningPoints: data.keyLearningPoints,
    publishDate: data.publishDate,
    status: "draft",
    questions: data.questions,
  };
}

export async function saveChallengeAction(
  _prev: ChallengeFormState,
  formData: FormData
): Promise<ChallengeFormState> {
  const admin = await requireAdmin();

  const id = formData.get("id");
  const publish = formData.get("publish") === "true";
  const input = parseForm(formData);
  if ("error" in input) return { status: "error", message: input.error };

  const duplicate = await challengeExistsForDate(input.publishDate);
  const editing = typeof id === "string" && id.length > 0;
  if (duplicate && !editing) {
    return { status: "error", message: `A challenge already exists for ${input.publishDate}.` };
  }

  try {
    const withStatus: ChallengeInput = {
      ...input,
      status: publish ? "published" : "draft",
    };
    if (editing) {
      await updateChallenge(id as string, withStatus);
      capture({
        event: analyticsEvents.challengeSaved,
        distinctId: admin.userId,
        properties: {
          challengeId: id,
          isNew: false,
          published: publish,
          difficulty: withStatus.difficulty,
          questionCount: withStatus.questions.length,
        },
      });
      revalidatePath("/admin");
      revalidatePath("/");
      redirect(`/admin`);
    }
    const created = await createChallenge(withStatus, "manual");
    capture({
      event: analyticsEvents.challengeSaved,
      distinctId: admin.userId,
      properties: {
        challengeId: created.id,
        isNew: true,
        published: publish,
        difficulty: withStatus.difficulty,
        questionCount: withStatus.questions.length,
      },
    });
    revalidatePath("/admin");
    revalidatePath("/");
    redirect(`/admin`);
    return { status: "idle" }; // unreachable — redirect throws
  } catch (error) {
    if (isRedirect(error)) throw error;
    console.error("saveChallengeAction failed", error);
    return { status: "error", message: "Saving failed. Check the server logs." };
  }
}

/** Generates tomorrow's (or a given date's) challenge with AI as a draft. */
export async function generateChallengeAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();

  const rawDate = String(formData.get("date") ?? "");
  const date = isValidDateParam(rawDate) ? rawDate : addDaysUTC(todayUTC(), 1);

  if (await challengeExistsForDate(date)) {
    redirect(`/admin?error=exists-${date}`);
  }

  const generated = await generateChallengeForDate(date, { distinctId: admin.userId });
  const challenge = await createChallenge(
    {
      title: generated.title,
      description: generated.description,
      category: generated.category,
      difficulty: generated.difficulty,
      readingMinutes: generated.readingMinutes,
      contentMd: generated.contentMd,
      keyLearningPoints: generated.keyLearningPoints,
      publishDate: date,
      status: "draft",
      questions: generated.questions,
    },
    "ai"
  );

  logEvent("info", "AI challenge draft generated", {
    posthogDistinctId: admin.userId,
    challengeId: challenge.id,
    questionCount: generated.questions.length,
  });
  capture({
    event: analyticsEvents.challengeGenerated,
    distinctId: admin.userId,
    properties: {
      challengeId: challenge.id,
      difficulty: generated.difficulty,
      questionCount: generated.questions.length,
    },
  });

  revalidatePath("/admin");
  redirect(`/admin/challenges/${challenge.id}/edit`);
}

export async function setChallengeStatusAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!id || !["draft", "scheduled", "published", "unpublished"].includes(status)) {
    return;
  }
  await setChallengeStatus(id, status as "draft" | "scheduled" | "published" | "unpublished");
  capture({
    event: analyticsEvents.challengeStatusChanged,
    distinctId: admin.userId,
    properties: { challengeId: id, status },
  });
  revalidatePath("/admin");
  revalidatePath("/");
  revalidatePath("/history");
}

export async function retryEvaluationAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const submissionId = String(formData.get("submissionId") ?? "");
  if (!submissionId) return;
  try {
    await retryFailedSubmission(submissionId);
  } catch (error) {
    console.error("retryEvaluationAction failed", error);
  }
  revalidatePath("/admin");
  revalidatePath("/leaderboard");
}

function isRedirect(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof (error as { digest?: unknown }).digest === "string" &&
    ((error as { digest: string }).digest.startsWith("NEXT_REDIRECT") ||
      (error as { digest: string }).digest === "NEXT_NOT_FOUND")
  );
}
