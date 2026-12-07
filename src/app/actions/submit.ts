"use server";

import { revalidatePath } from "next/cache";

import { getChallengeById } from "@/lib/challenges/service";
import { requireUser } from "@/lib/auth/guards";
import {
  SubmissionError,
  submitAnswers,
  type IncomingAnswer,
} from "@/lib/submissions/service";

export type SubmitState = {
  status: "idle" | "error" | "success";
  message?: string;
  result?: { evaluationStatus: "evaluated" | "failed"; totalScore?: number };
};

export async function submitAnswersAction(
  _prev: SubmitState,
  formData: FormData
): Promise<SubmitState> {
  const user = await requireUser();

  const challengeId = String(formData.get("challengeId") ?? "");
  if (!challengeId) return { status: "error", message: "Missing challenge." };

  const challenge = await getChallengeById(challengeId);
  if (!challenge) return { status: "error", message: "Challenge not found." };

  // Objective answers arrive as repeated `answer_<questionId>` fields whose
  // values are option indices (checkboxes/radios); short answers as text.
  const byQuestion = new Map<string, IncomingAnswer>();
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("answer_") || typeof value !== "string") continue;
    const questionId = key.slice("answer_".length);
    const existing = byQuestion.get(questionId) ?? { questionId };

    if (/^\d+$/.test(value)) {
      const index = Number(value);
      existing.selectedOptions = [...(existing.selectedOptions ?? []), index];
    } else if (value.trim().length > 0) {
      existing.responseText = (existing.responseText ?? "") + value.trim();
    }
    byQuestion.set(questionId, existing);
  }

  try {
    const result = await submitAnswers({
      userId: user.userId,
      challenge,
      answers: [...byQuestion.values()],
    });
    revalidatePath("/");
    revalidatePath(`/challenges/${challenge.publishDate}`);
    revalidatePath(`/challenges/${challenge.publishDate}/results`);
    revalidatePath("/leaderboard");
    revalidatePath("/history");
    revalidatePath("/profile");
    return {
      status: "success",
      result: { evaluationStatus: result.status, totalScore: result.totalScore },
    };
  } catch (error) {
    if (error instanceof SubmissionError) {
      return { status: "error", message: error.message };
    }
    console.error("submitAnswersAction failed", error);
    return { status: "error", message: "Something went wrong. Please try again." };
  }
}
