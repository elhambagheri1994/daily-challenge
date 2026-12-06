"use server";

import { revalidatePath } from "next/cache";

import { getChallengeById } from "@/lib/challenges/service";
import { requireUser } from "@/lib/auth/guards";
import { SubmissionError, submitAnswers } from "@/lib/submissions/service";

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

  const answers: { questionId: string; responseText: string }[] = [];
  for (const [key, value] of formData.entries()) {
    if (key.startsWith("answer_") && typeof value === "string") {
      answers.push({ questionId: key.slice("answer_".length), responseText: value });
    }
  }

  try {
    const result = await submitAnswers({ userId: user.userId, challenge, answers });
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
